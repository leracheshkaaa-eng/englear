// The EngLean Telegram bot: payments with Telegram Stars (XTR) and daily reminders. One function, four callers:
//   1. the site (POST {action:'invoice', product}, user JWT): creates a star_orders row and returns a
//      t.me invoice link (monthly plans become Telegram Star subscriptions, renewed every 30 days);
//   2. Telegram (POST update, X-Telegram-Bot-Api-Secret-Token): checks the order on pre_checkout_query,
//      credits it on successful_payment (stars_fulfill), answers /start, /paysupport, /terms;
//   3. setup (GET ?setup=1): points the bot's webhook here and sets its command list. Harmless to repeat.
//   4. pg_cron (POST ?remind=1, every hour): reminders to learners who linked the bot (see 0040). Idempotent.
//      The site links an account with POST {action:'link', tz} (user JWT) → t.me/<bot>?start=<token>.
//
// Secret: TELEGRAM_BOT_TOKEN (from @BotFather). The webhook secret is derived from it.
// Deployed with verify_jwt = false: Telegram sends no JWT; the site's calls are checked below.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

const SITE = 'https://www.englean.app'
const SUPPORT_EMAIL = 'hello@englean.app'
const SUBSCRIPTION_PERIOD = 2592000 // 30 days — the only period Telegram allows

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? ''
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

async function tg(method: string, params: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  const data = await res.json().catch(() => ({ ok: false, description: `http ${res.status}` }))
  if (!data.ok) throw new Error(`${method}: ${data.description}`)
  return data.result
}

async function webhookSecret() {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`englean-webhook:${TOKEN}`))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const NAMES: Record<string, { title: string; description: string }> = {
  coins_1000: { title: '1000 coins', description: 'EngLean coins for AI lessons, the tutor and the shop.' },
  coins_2500: { title: '2500 coins', description: 'EngLean coins (+25% bonus) for AI lessons, the tutor and the shop.' },
  coins_6000: { title: '6000 coins', description: 'EngLean coins (+50% bonus) for AI lessons, the tutor and the shop.' },
  plus_month: { title: 'EngLean Plus — month', description: 'Plus for 30 days, renews monthly. Cancel any time in Telegram.' },
  plus_year: { title: 'EngLean Plus — year', description: 'Plus for 12 months, one payment.' },
  family_month: { title: 'EngLean Family — month', description: 'Family plan for 30 days, renews monthly. Cancel any time in Telegram.' },
}

// ---------- 1. the site asks for an invoice ----------
async function createInvoice(req: Request, body: Record<string, unknown>) {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(jwt)
  if (!auth?.user) return json({ error: 'unauthorized' }, 401)
  const { data: p } = await admin.from('store_products').select('code, kind, interval, stars, stars_promo, promo_until, active')
    .eq('code', String(body.product ?? '')).maybeSingle()
  if (!p || !p.active || !p.stars) return json({ error: 'not_found' }, 404)

  // the promo price while a promo runs; the order keeps it (subscriptions renew at it)
  const promo = p.stars_promo && p.promo_until && new Date(p.promo_until) > new Date()
  const stars: number = promo ? p.stars_promo : p.stars
  const recurring = p.kind === 'subscription' && p.interval === 'month'
  const { data: order, error } = await admin.from('star_orders')
    .insert({ user_id: auth.user.id, product_code: p.code, stars, recurring }).select('id').single()
  if (error) throw error
  const name = NAMES[p.code] ?? { title: p.code, description: 'EngLean purchase' }
  const url = await tg('createInvoiceLink', {
    title: name.title,
    description: name.description,
    payload: order.id,
    currency: 'XTR',
    prices: [{ label: promo ? `${name.title} (−${Math.round(100 - (100 * stars) / p.stars)}% offer)` : name.title, amount: stars }],
    ...(recurring ? { subscription_period: SUBSCRIPTION_PERIOD } : {}),
  })
  return json({ url })
}

// ---------- reminders ----------
type Lang = 'ru' | 'uk' | 'en'
const langOf = (l?: string | null): Lang => (l === 'uk' ? 'uk' : l === 'ru' ? 'ru' : l === 'en' ? 'en' : l ? 'en' : 'ru')

const TXT = {
  ru: {
    linked: (h: number) => `Готово, я на связи! 🦊\nЕсли до ${h}:00 ты ещё не позанимаешься, я напомню — одно сообщение в день, не больше.\n\n/time 20 — другое время\n/stop — выключить напоминания`,
    badToken: 'Ссылка устарела. Открой englean.app и нажми «Подключить Telegram» ещё раз.',
    stopped: 'Хорошо, больше не пишу. Включить снова — /remind',
    resumed: (h: number) => `Напоминания включены: в ${h}:00, если ты ещё не позанималась(-ся) в этот день.`,
    time: (h: number) => `Теперь напоминаю в ${h}:00.`,
    timeHelp: 'Напиши час от 0 до 23, например: /time 20',
    notLinked: 'Сначала подключи аккаунт: на englean.app нажми «Подключить Telegram».',
    streak: (n: number, title: string) => `🔥 ${n} ${plural(n, 'день', 'дня', 'дней')} подряд — не дай серии сгореть!\nСегодня ещё не было ни одного задания. Следующее: «${title}», около 5 минут.`,
    plain: (title: string) => `🦊 Лин на связи! 5 минут английского сегодня?\nСледующее задание: «${title}».`,
    plainNoTitle: '🦊 Лин на связи! 5 минут английского сегодня?',
    go: '▶ Начать',
    bye: 'Я напоминал несколько дней подряд и, кажется, мешаю — поэтому замолкаю. Захочешь вернуться к английскому — напиши /remind, и я снова буду рядом. 🦊',
    hello: 'Привет! Я Лин, бот EngLean 🦊\nЯ напоминаю о занятиях и принимаю оплату Telegram Stars. Чтобы получать напоминания, открой englean.app и нажми «Подключить Telegram».',
  },
  uk: {
    linked: (h: number) => `Готово, я на зв'язку! 🦊\nЯкщо до ${h}:00 ти ще не позаймаєшся, я нагадаю — одне повідомлення на день, не більше.\n\n/time 20 — інший час\n/stop — вимкнути нагадування`,
    badToken: 'Посилання застаріло. Відкрий englean.app і натисни «Підключити Telegram» ще раз.',
    stopped: 'Добре, більше не пишу. Увімкнути знову — /remind',
    resumed: (h: number) => `Нагадування увімкнено: о ${h}:00, якщо ти ще не займався(-лася) цього дня.`,
    time: (h: number) => `Тепер нагадую о ${h}:00.`,
    timeHelp: 'Напиши годину від 0 до 23, наприклад: /time 20',
    notLinked: 'Спочатку підключи акаунт: на englean.app натисни «Підключити Telegram».',
    streak: (n: number, title: string) => `🔥 ${n} ${plural(n, 'день', 'дні', 'днів')} поспіль — не дай серії згоріти!\nСьогодні ще не було жодного завдання. Наступне: «${title}», близько 5 хвилин.`,
    plain: (title: string) => `🦊 Лін на зв'язку! 5 хвилин англійської сьогодні?\nНаступне завдання: «${title}».`,
    plainNoTitle: `🦊 Лін на зв'язку! 5 хвилин англійської сьогодні?`,
    go: '▶ Почати',
    bye: 'Я нагадував кілька днів поспіль і, здається, заважаю — тож замовкаю. Захочеш повернутися до англійської — напиши /remind, і я знову буду поруч. 🦊',
    hello: 'Привіт! Я Лін, бот EngLean 🦊\nЯ нагадую про заняття й приймаю оплату Telegram Stars. Щоб отримувати нагадування, відкрий englean.app і натисни «Підключити Telegram».',
  },
  en: {
    linked: (h: number) => `Done, I'm here! 🦊\nIf you haven't studied by ${h}:00, I'll remind you — one message a day, no more.\n\n/time 20 — another time\n/stop — turn reminders off`,
    badToken: 'This link has expired. Open englean.app and press "Connect Telegram" again.',
    stopped: 'OK, no more messages. Turn them back on with /remind',
    resumed: (h: number) => `Reminders are on: at ${h}:00 if you haven't studied that day.`,
    time: (h: number) => `Now I'll remind you at ${h}:00.`,
    timeHelp: 'Send an hour from 0 to 23, for example: /time 20',
    notLinked: 'Connect your account first: on englean.app press "Connect Telegram".',
    streak: (n: number, title: string) => `🔥 ${n}-day streak — don't let it burn out!\nNo tasks yet today. Next up: "${title}", about 5 minutes.`,
    plain: (title: string) => `🦊 Lean here! 5 minutes of English today?\nNext task: "${title}".`,
    plainNoTitle: '🦊 Lean here! 5 minutes of English today?',
    go: '▶ Start',
    bye: "I've reminded you a few days in a row and it seems I'm in the way, so I'll go quiet. Want to get back to English? Send /remind and I'll be here. 🦊",
    hello: "Hi! I'm Lean, the EngLean bot 🦊\nI send study reminders and take Telegram Stars payments. To get reminders, open englean.app and press \"Connect Telegram\".",
  },
}
function plural(n: number, one: string, few: string, many: string) {
  const a = n % 10, b = n % 100
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many
}

const MAX_IGNORED = 5
const validTz = (tz: unknown) => {
  try {
    if (typeof tz !== 'string' || !tz) return null
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return tz
  } catch {
    return null
  }
}
function localNow(tz: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).map((p) => [p.type, p.value]),
  )
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) }
}

/** The next unfinished free task set at the learner's level (then the next level). */
async function nextLesson(userId: string, level: string) {
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
  const i = Math.max(0, levels.indexOf(level))
  const [{ data: lessons }, { data: done }] = await Promise.all([
    admin.from('lessons').select('id, title, cefr, sequence, position').eq('scope', 'library').eq('kind', 'lesson').eq('status', 'published')
      .in('cefr', levels.slice(i, i + 2)).order('cefr').order('sequence').order('position').limit(100),
    admin.from('lesson_progress').select('lesson_id').eq('student_id', userId).eq('status', 'completed'),
  ])
  const finished = new Set((done ?? []).map((d: any) => d.lesson_id))
  const open = (lessons ?? []).filter((l: any) => !finished.has(l.id))
  return (open.find((l: any) => l.cefr === levels[i]) ?? open[0] ?? null) as { id: string; title: string } | null
}

async function remindAll() {
  const { data: links } = await admin.from('telegram_links').select('user_id, chat_id, remind_hour, tz, last_reminded_on, ignored')
    .eq('remind', true).not('chat_id', 'is', null)
  const todayUtc = new Date().toISOString().slice(0, 10)
  let sent = 0
  for (const l of links ?? []) {
    try {
      const { day, hour } = localNow(l.tz)
      if (hour !== l.remind_hour || l.last_reminded_on === day) continue
      const [{ data: w }, { data: st }] = await Promise.all([
        admin.from('wallets').select('streak, last_active_day, freezes').eq('user_id', l.user_id).maybeSingle(),
        admin.from('user_settings').select('english_level, interface_language').eq('user_id', l.user_id).maybeSingle(),
      ])
      // learned today already (the streak counts UTC days, like the site): nothing to say
      if (w?.last_active_day === todayUtc) {
        await admin.from('telegram_links').update({ last_reminded_on: day, ignored: 0 }).eq('user_id', l.user_id)
        continue
      }
      const t = TXT[langOf(st?.interface_language)]
      if (l.ignored >= MAX_IGNORED) {
        await tg('sendMessage', { chat_id: l.chat_id, text: t.bye }).catch(() => {})
        await admin.from('telegram_links').update({ remind: false, ignored: 0, last_reminded_on: day }).eq('user_id', l.user_id)
        continue
      }
      const missed = w?.last_active_day ? Math.round((Date.parse(todayUtc) - Date.parse(w.last_active_day)) / 86400000) - 1 : 99
      const streak = w?.streak && missed <= (w.freezes ?? 0) ? w.streak : 0
      const lesson = await nextLesson(l.user_id, st?.english_level ?? 'A1')
      const text = streak > 0 && lesson ? t.streak(streak, lesson.title) : lesson ? t.plain(lesson.title) : t.plainNoTitle
      const url = lesson ? `${SITE}/lesson/${lesson.id}?src=tg` : `${SITE}/?src=tg`
      try {
        await tg('sendMessage', { chat_id: l.chat_id, text, reply_markup: { inline_keyboard: [[{ text: t.go, url }]] } })
        sent++
      } catch (e) {
        // blocked the bot or deleted the chat: stop writing
        if (/403|blocked|chat not found|deactivated/i.test(String(e))) {
          await admin.from('telegram_links').update({ remind: false }).eq('user_id', l.user_id)
          continue
        }
        throw e
      }
      await admin.from('telegram_links').update({ last_reminded_on: day, ignored: l.ignored + 1 }).eq('user_id', l.user_id)
    } catch (e) {
      console.error('reminder failed', l.user_id, e)
    }
  }
  return json({ ok: true, sent })
}

// the site asks for a link that connects this account to the bot
async function createLink(req: Request, body: Record<string, unknown>) {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(jwt)
  if (!auth?.user) return json({ error: 'unauthorized' }, 401)
  // the same token for a day: the site may ask again (another page) before Start is pressed
  const { data: old } = await admin.from('telegram_links').select('link_token, token_created_at').eq('user_id', auth.user.id).maybeSingle()
  const reuse = old?.link_token && Date.now() - Date.parse(old.token_created_at) < 86400000
  const token = reuse ? old!.link_token : [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
  const row: Record<string, unknown> = { user_id: auth.user.id, link_token: token, token_created_at: reuse ? old!.token_created_at : new Date().toISOString() }
  const tz = validTz(body.tz)
  if (tz) row.tz = tz
  const { error } = await admin.from('telegram_links').upsert(row, { onConflict: 'user_id' })
  if (error) throw error
  const me = await tg('getMe', {})
  return json({ url: `https://t.me/${me.username}?start=${token}` })
}

async function linkChat(m: any, token: string) {
  const { data: row } = await admin.from('telegram_links').select('user_id, remind_hour, token_created_at').eq('link_token', token).maybeSingle()
  const fresh = row && Date.now() - Date.parse(row.token_created_at) < 7 * 86400000
  if (!row || !fresh) return say(m, (t) => t.badToken)
  // one chat ↔ one account: free this chat from another account first
  await admin.from('telegram_links').update({ chat_id: null }).eq('chat_id', m.chat.id).neq('user_id', row.user_id)
  await admin.from('telegram_links').update({
    chat_id: m.chat.id, tg_username: m.from?.username ?? null, linked_at: new Date().toISOString(),
    link_token: null, remind: true, ignored: 0,
  }).eq('user_id', row.user_id)
  const { data: st } = await admin.from('user_settings').select('interface_language').eq('user_id', row.user_id).maybeSingle()
  await tg('sendMessage', { chat_id: m.chat.id, text: TXT[langOf(st?.interface_language)].linked(row.remind_hour) })
}

/** Reply in the language of the linked account (or of the Telegram app). */
async function say(m: any, pick: (t: typeof TXT.ru) => string, extra: Record<string, unknown> = {}) {
  const { data: link } = await admin.from('telegram_links').select('user_id').eq('chat_id', m.chat.id).maybeSingle()
  let lang: Lang = langOf(String(m.from?.language_code ?? '').slice(0, 2) || null)
  if (link) {
    const { data: st } = await admin.from('user_settings').select('interface_language').eq('user_id', link.user_id).maybeSingle()
    if (st?.interface_language) lang = langOf(st.interface_language)
  }
  await tg('sendMessage', { chat_id: m.chat.id, text: pick(TXT[lang]), ...extra })
}

async function reminderCommand(m: any, text: string) {
  const { data: link } = await admin.from('telegram_links').select('user_id, remind_hour').eq('chat_id', m.chat.id).maybeSingle()
  if (!link) return say(m, (t) => t.notLinked)
  if (text.startsWith('/stop')) {
    await admin.from('telegram_links').update({ remind: false }).eq('user_id', link.user_id)
    return say(m, (t) => t.stopped)
  }
  if (text.startsWith('/remind')) {
    await admin.from('telegram_links').update({ remind: true, ignored: 0 }).eq('user_id', link.user_id)
    return say(m, (t) => t.resumed(link.remind_hour))
  }
  const h = Number(text.split(/\s+/)[1])
  if (!Number.isInteger(h) || h < 0 || h > 23) return say(m, (t) => t.timeHelp)
  await admin.from('telegram_links').update({ remind_hour: h, remind: true }).eq('user_id', link.user_id)
  return say(m, (t) => t.time(h))
}

// ---------- 2. Telegram updates ----------
async function onUpdate(u: any) {
  const q = u.pre_checkout_query
  if (q) {
    const { data: o } = await admin.from('star_orders').select('id, stars, status, recurring').eq('id', q.invoice_payload).maybeSingle()
    // a one-off order is paid once; a subscription order is renewed with the same payload
    const ok = !!o && q.currency === 'XTR' && q.total_amount === o.stars && (o.status === 'pending' || o.recurring)
    await tg('answerPreCheckoutQuery', ok
      ? { pre_checkout_query_id: q.id, ok: true }
      : { pre_checkout_query_id: q.id, ok: false, error_message: 'This order is no longer valid. Please start the purchase again on englean.app.' })
    return
  }

  const m = u.message
  if (!m) return
  const pay = m.successful_payment
  if (pay) {
    const r = await admin.rpc('stars_fulfill', {
      p_order: pay.invoice_payload,
      p_charge: pay.telegram_payment_charge_id,
      p_tg_user: m.from.id,
      p_stars: pay.total_amount,
      p_recurring: !!pay.is_recurring,
      p_first: !!pay.is_first_recurring,
      p_expires: pay.subscription_expiration_date ? new Date(pay.subscription_expiration_date * 1000).toISOString() : null,
    })
    if (r.error) {
      console.error('stars_fulfill failed', pay.telegram_payment_charge_id, r.error)
      await tg('sendMessage', { chat_id: m.chat.id, text: `Payment received, but we could not credit it automatically. Please write to ${SUPPORT_EMAIL} — we will fix it.` })
      return
    }
    if (r.data === 'ok') {
      await tg('sendMessage', {
        chat_id: m.chat.id,
        text: pay.is_recurring && !pay.is_first_recurring
          ? 'Your EngLean subscription has been renewed. Thank you!'
          : 'Thank you! Your purchase is already in your EngLean account — refresh the page on the site.',
        reply_markup: { inline_keyboard: [[{ text: 'Open EngLean', url: SITE }]] },
      })
    }
    return
  }

  const text = String(m.text ?? '').trim()
  const start = text.match(/^\/start\s+([0-9a-f]{32})$/)
  if (start) return await linkChat(m, start[1])
  if (/^\/(stop|remind|time)\b/.test(text)) return await reminderCommand(m, text)
  if (text.startsWith('/paysupport')) {
    await tg('sendMessage', { chat_id: m.chat.id, text: `Questions about a payment or a refund? Write to ${SUPPORT_EMAIL} and include the date of the payment. We answer within 2 working days.` })
  } else if (text.startsWith('/terms')) {
    await tg('sendMessage', { chat_id: m.chat.id, text: `Terms: ${SITE}/terms\nRefunds: ${SITE}/refund\nPrivacy: ${SITE}/privacy` })
  } else if (text.startsWith('/start') || m.chat.type === 'private') {
    await say(m, (t) => t.hello, { reply_markup: { inline_keyboard: [[{ text: 'EngLean', url: `${SITE}/?src=tg` }]] } })
  }
}

// ---------- 3. setup ----------
async function setup(req: Request) {
  const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/telegram-stars`
  await tg('setWebhook', { url, secret_token: await webhookSecret(), allowed_updates: ['message', 'pre_checkout_query'] })
  await tg('setMyCommands', {
    commands: [
      { command: 'start', description: 'About the bot' },
      { command: 'time', description: 'Reminder time, e.g. /time 20' },
      { command: 'stop', description: 'Turn reminders off' },
      { command: 'remind', description: 'Turn reminders on' },
      { command: 'paysupport', description: 'Help with a payment' },
      { command: 'terms', description: 'Terms and refunds' },
    ],
  })
  return json({ ok: true, webhook: url })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (!TOKEN) return json({ error: 'bot_not_configured' }, 503)
  try {
    if (req.method === 'GET' && new URL(req.url).searchParams.get('setup') === '1') return await setup(req)
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
    if (new URL(req.url).searchParams.get('remind') === '1') return await remindAll()

    const secret = req.headers.get('X-Telegram-Bot-Api-Secret-Token')
    if (secret !== null) {
      if (secret !== (await webhookSecret())) return json({ error: 'forbidden' }, 403)
      await onUpdate(await req.json())
      return json({ ok: true })
    }
    const body = await req.json().catch(() => ({}))
    if (body.action === 'invoice') return await createInvoice(req, body)
    if (body.action === 'link') return await createLink(req, body)
    return json({ error: 'bad_request' }, 400)
  } catch (e) {
    console.error('telegram-stars failed', e)
    return json({ error: 'failed' }, 500)
  }
})
