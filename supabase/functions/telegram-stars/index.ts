// The EngLean Telegram bot: payments with Telegram Stars (XTR) and daily reminders. One function, four callers:
//   1. the site (POST {action:'invoice', product}, user JWT): creates a star_orders row and returns a
//      t.me invoice link (monthly plans become Telegram Star subscriptions, renewed every 30 days);
//   2. Telegram (POST update, X-Telegram-Bot-Api-Secret-Token): checks the order on pre_checkout_query,
//      credits it on successful_payment (stars_fulfill), answers /start, /paysupport, /terms;
//   3. setup (GET ?setup=1): points the bot's webhook here and sets its command list. Harmless to repeat.
//   4. pg_cron (POST ?remind=1, every hour): reminders to learners who linked the bot (see 0040). Idempotent.
//      The site links an account with POST {action:'link', tz} (user JWT) → t.me/<bot>?start=<token>.
//      The same hourly call sends the word of the day (09:00 local) and the Sunday summary (18:00 local).
//   5. "Sign in with Telegram" (see 0041): POST {action:'login_start'} → t.me/<bot>?start=login_<token>;
//      the person presses Start; POST {action:'login_check', token} → a one-time token_hash for verifyOtp.
//   6. The Mini App: the menu button and message buttons open the site inside Telegram; POST {action:'webapp_login',
//      initData} checks Telegram's signature and signs that Telegram account in (same accounts as 5).
//   The chat also has a quiz (/quiz, inline buttons): 3 right answers a day count as a day of the streak.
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
    linked: (h: number) => `Готово, я на связи! 🦊\nУтром пришлю слово дня, а в ${h}:00 напомню, если ты ещё не позанимаешься. По воскресеньям — итоги недели.\n\n/quiz — мини-квиз прямо здесь\n/time 20 — другое время напоминания\n/words — выключить слово дня\n/stop — выключить напоминания`,
    wordTitle: '🌅 Слово дня',
    know: '✅ Знаю',
    learn: '➕ Учить',
    quizBtn: '🧩 Квиз',
    knowOk: 'Отлично, отметил как известное!',
    learnOk: 'Добавил в твои слова на сайте 📚',
    right: '✅ Верно!',
    wrong: (a: string) => `❌ Правильный ответ: ${a}`,
    next: '➡️ Ещё вопрос',
    dayDone: (n: number) => `🔥 3 верных ответа — день засчитан! Серия: ${n} ${plural(n, 'день', 'дня', 'дней')}.`,
    quizEmpty: 'Вопросы пока закончились — загляни на сайт 🦊',
    weekly: (a: number, l: number, w: number, st: number) => `📊 Твоя неделя в EngLean\n✍️ Ответов: ${a}\n📘 Заданий пройдено: ${l}\n🧠 Слов выучено: ${w}\n🔥 Серия: ${st} ${plural(st, 'день', 'дня', 'дней')}\n\nТак держать! 🦊`,
    wordsOn: 'Слово дня включено: каждое утро в 9:00.',
    wordsOff: 'Слово дня выключено. Включить снова — /words',
    loginOk: '✅ Готово! Возвращайся на сайт — ты уже вошла(-шёл).\nСюда буду присылать слово дня и напоминания. /stop — выключить.',
    loginBad: 'Ссылка для входа устарела. Нажми «Войти через Telegram» на сайте ещё раз.',
    open: 'Открыть EngLean',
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
    hello: 'Привет! Я Лин, бот EngLean 🦊\nЯ напоминаю о занятиях и принимаю оплату Telegram Stars. Открой EngLean прямо здесь — кнопкой ниже или «EngLean» рядом с полем ввода. Вход сам, без пароля.',
  },
  uk: {
    linked: (h: number) => `Готово, я на зв'язку! 🦊\nЗранку надішлю слово дня, а о ${h}:00 нагадаю, якщо ти ще не позаймаєшся. Щонеділі — підсумки тижня.\n\n/quiz — міні-квіз просто тут\n/time 20 — інший час нагадування\n/words — вимкнути слово дня\n/stop — вимкнути нагадування`,
    wordTitle: '🌅 Слово дня',
    know: '✅ Знаю',
    learn: '➕ Вчити',
    quizBtn: '🧩 Квіз',
    knowOk: 'Чудово, позначив як відоме!',
    learnOk: 'Додав у твої слова на сайті 📚',
    right: '✅ Правильно!',
    wrong: (a: string) => `❌ Правильна відповідь: ${a}`,
    next: '➡️ Ще питання',
    dayDone: (n: number) => `🔥 3 правильні відповіді — день зараховано! Серія: ${n} ${plural(n, 'день', 'дні', 'днів')}.`,
    quizEmpty: 'Питання поки закінчилися — зазирни на сайт 🦊',
    weekly: (a: number, l: number, w: number, st: number) => `📊 Твій тиждень в EngLean\n✍️ Відповідей: ${a}\n📘 Завдань пройдено: ${l}\n🧠 Слів вивчено: ${w}\n🔥 Серія: ${st} ${plural(st, 'день', 'дні', 'днів')}\n\nТак тримати! 🦊`,
    wordsOn: 'Слово дня увімкнено: щоранку о 9:00.',
    wordsOff: 'Слово дня вимкнено. Увімкнути знову — /words',
    loginOk: '✅ Готово! Повертайся на сайт — ти вже увійшов(-шла).\nСюди надсилатиму слово дня й нагадування. /stop — вимкнути.',
    loginBad: 'Посилання для входу застаріло. Натисни «Увійти через Telegram» на сайті ще раз.',
    open: 'Відкрити EngLean',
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
    hello: 'Привіт! Я Лін, бот EngLean 🦊\nЯ нагадую про заняття й приймаю оплату Telegram Stars. Відкрий EngLean просто тут — кнопкою нижче або «EngLean» біля поля вводу. Вхід сам, без пароля.',
  },
  en: {
    linked: (h: number) => `Done, I'm here! 🦊\nIn the morning I'll send a word of the day, and at ${h}:00 a reminder if you haven't studied yet. On Sundays, your week in numbers.\n\n/quiz — a mini quiz right here\n/time 20 — another reminder time\n/words — turn off the word of the day\n/stop — turn reminders off`,
    wordTitle: '🌅 Word of the day',
    know: '✅ I know it',
    learn: '➕ Learn',
    quizBtn: '🧩 Quiz',
    knowOk: 'Great, marked as known!',
    learnOk: 'Added to your words on the site 📚',
    right: '✅ Correct!',
    wrong: (a: string) => `❌ The answer is: ${a}`,
    next: '➡️ Next question',
    dayDone: (n: number) => `🔥 3 right answers — today counts! Streak: ${n} day${n === 1 ? '' : 's'}.`,
    quizEmpty: 'No more questions for now — have a look at the site 🦊',
    weekly: (a: number, l: number, w: number, st: number) => `📊 Your week in EngLean\n✍️ Answers: ${a}\n📘 Tasks completed: ${l}\n🧠 Words learned: ${w}\n🔥 Streak: ${st} day${st === 1 ? '' : 's'}\n\nKeep it up! 🦊`,
    wordsOn: 'Word of the day is on: every morning at 9:00.',
    wordsOff: 'Word of the day is off. Turn it back on with /words',
    loginOk: "✅ Done! Go back to the site — you're signed in.\nI'll send the word of the day and reminders here. /stop to turn them off.",
    loginBad: 'This sign-in link has expired. Press "Sign in with Telegram" on the site again.',
    open: 'Open EngLean',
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
    hello: "Hi! I'm Lean, the EngLean bot 🦊\nI send study reminders and take Telegram Stars payments. Open EngLean right here: the button below or \"EngLean\" next to the message field. No password needed.",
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
  const day = `${parts.year}-${parts.month}-${parts.day}`
  return { day, hour: Number(parts.hour), weekday: new Date(day + 'T12:00:00Z').getUTCDay() }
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

const WORD_HOUR = 9
const WEEKLY_HOUR = 18

async function hourly() {
  const { data: links } = await admin.from('telegram_links')
    .select('user_id, chat_id, remind, remind_hour, tz, last_reminded_on, ignored, words, last_word_on, weekly, last_weekly_on')
    .not('chat_id', 'is', null)
  const todayUtc = new Date().toISOString().slice(0, 10)
  let sent = 0
  for (const l of links ?? []) {
    try {
      const { day, hour, weekday } = localNow(l.tz)
      if (l.words && hour === WORD_HOUR && l.last_word_on !== day) {
        await admin.from('telegram_links').update({ last_word_on: day }).eq('user_id', l.user_id)
        if (await sendWord(l.user_id, l.chat_id)) sent++
      }
      if (l.weekly && weekday === 0 && hour === WEEKLY_HOUR && l.last_weekly_on !== day) {
        await admin.from('telegram_links').update({ last_weekly_on: day }).eq('user_id', l.user_id)
        if (await sendWeekly(l.user_id, l.chat_id)) sent++
      }
      if (!l.remind || hour !== l.remind_hour || l.last_reminded_on === day) continue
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
        await admin.from('telegram_links').update({ remind: false, words: false, ignored: 0, last_reminded_on: day }).eq('user_id', l.user_id)
        continue
      }
      const missed = w?.last_active_day ? Math.round((Date.parse(todayUtc) - Date.parse(w.last_active_day)) / 86400000) - 1 : 99
      const streak = w?.streak && missed <= (w.freezes ?? 0) ? w.streak : 0
      const lesson = await nextLesson(l.user_id, st?.english_level ?? 'A1')
      const text = streak > 0 && lesson ? t.streak(streak, lesson.title) : lesson ? t.plain(lesson.title) : t.plainNoTitle
      const url = lesson ? `${SITE}/lesson/${lesson.id}?src=tg` : WEBAPP
      try {
        await tg('sendMessage', { chat_id: l.chat_id, text, reply_markup: { inline_keyboard: [[{ text: t.go, web_app: { url } }]] } })
        sent++
      } catch (e) {
        // blocked the bot or deleted the chat: stop writing
        if (/403|blocked|chat not found|deactivated/i.test(String(e))) {
          await admin.from('telegram_links').update({ remind: false, words: false, weekly: false }).eq('user_id', l.user_id)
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

// ---------- word of the day, quiz, weekly summary ----------
const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const shuffle = <T,>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

async function userOf(chatId: number) {
  const { data: link } = await admin.from('telegram_links').select('user_id, quiz_day, quiz_right').eq('chat_id', chatId).maybeSingle()
  if (!link) return null
  const { data: st } = await admin.from('user_settings').select('english_level, interface_language, native_language').eq('user_id', link.user_id).maybeSingle()
  return { ...link, level: st?.english_level ?? 'A1', lang: langOf(st?.interface_language), native: st?.native_language ?? null }
}

async function sendWord(userId: string, chatId: number) {
  const { data: st } = await admin.from('user_settings').select('english_level, interface_language, native_language').eq('user_id', userId).maybeSingle()
  const t = TXT[langOf(st?.interface_language)]
  const level = st?.english_level ?? 'A1'
  const [{ data: pool }, { data: seen }] = await Promise.all([
    admin.from('dictionary_words').select('id').eq('cefr_level', level).eq('language', 'en').not('translation', 'is', null).limit(1000),
    admin.from('student_word_progress').select('word_id').eq('student_id', userId),
  ])
  const known = new Set((seen ?? []).map((x: any) => x.word_id))
  const fresh = (pool ?? []).filter((x: any) => !known.has(x.id))
  if (!fresh.length) return false
  const id = fresh[Math.floor(Math.random() * fresh.length)].id
  const { data: w } = await admin.from('dictionary_words').select('id, word, translation, pronunciation, example').eq('id', id).single()
  let tr = w.translation as string
  const native = st?.native_language && st.native_language !== 'ru' ? st.native_language : null
  if (native) {
    const { data: x } = await admin.from('word_translations').select('translation').eq('word_id', id).eq('lang', native).maybeSingle()
    if (x?.translation) tr = x.translation
  }
  const text = `${t.wordTitle}\n\n<b>${esc(w.word)}</b>${w.pronunciation ? ' ' + esc(w.pronunciation) : ''} — ${esc(tr)}${w.example ? `\n<i>${esc(w.example)}</i>` : ''}`
  await tg('sendMessage', {
    chat_id: chatId, text, parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [[{ text: t.know, callback_data: `w:k:${id}` }, { text: t.learn, callback_data: `w:l:${id}` }], [{ text: t.quizBtn, callback_data: 'qz' }]] },
  })
  return true
}

async function sendQuiz(chatId: number) {
  const u = await userOf(chatId)
  const t = TXT[u?.lang ?? 'ru']
  const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
  const li = Math.max(0, levels.indexOf(u?.level ?? 'A1'))
  const { data: lessons } = await admin.from('lessons').select('id').eq('scope', 'library').eq('kind', 'lesson').eq('status', 'published')
    .in('cefr', levels.slice(Math.max(0, li - 1), li + 1))
  const { data: exs } = await admin.from('exercises').select('id, prompt, answer, options').eq('type', 'choice')
    .in('lesson_id', (lessons ?? []).map((l: any) => l.id)).limit(500)
  const ok = (exs ?? []).filter((e: any) => Array.isArray(e.options) && e.options.length >= 2 && e.options.length <= 4 &&
    e.options.every((o: unknown) => typeof o === 'string' && o.length <= 40) && e.options.includes(e.answer) && String(e.prompt ?? '').length <= 300)
  if (!ok.length) return tg('sendMessage', { chat_id: chatId, text: t.quizEmpty })
  const e = ok[Math.floor(Math.random() * ok.length)]
  const order = shuffle(e.options.map((_: string, i: number) => i))
  await tg('sendMessage', {
    chat_id: chatId, text: `🧩 ${e.prompt}`,
    reply_markup: { inline_keyboard: order.map((i: number) => [{ text: e.options[i], callback_data: `a:${e.id}:${i}` }]) },
  })
}

async function onAnswer(cb: any, exId: string, i: number) {
  const chatId = cb.message.chat.id
  const u = await userOf(chatId)
  const t = TXT[u?.lang ?? langOf(String(cb.from?.language_code ?? '').slice(0, 2) || null)]
  const { data: e } = await admin.from('exercises').select('prompt, answer, options, explanation').eq('id', exId).maybeSingle()
  if (!e) return tg('answerCallbackQuery', { callback_query_id: cb.id })
  const right = e.options?.[i] === e.answer
  await tg('answerCallbackQuery', { callback_query_id: cb.id, text: right ? t.right : undefined })
  const verdict = right ? t.right : t.wrong(e.answer)
  await tg('editMessageText', {
    chat_id: chatId, message_id: cb.message.message_id, parse_mode: 'HTML',
    text: `🧩 ${esc(e.prompt)}\n\n${verdict}${e.explanation ? `\n<i>${esc(e.explanation)}</i>` : ''}`,
    reply_markup: { inline_keyboard: [[{ text: t.next, callback_data: 'qz' }]] },
  }).catch(() => {})
  if (!right || !u) return
  // 3 right answers in a (UTC) day keep the streak going, like a task on the site
  const today = new Date().toISOString().slice(0, 10)
  const n = (u.quiz_day === today ? u.quiz_right : 0) + 1
  await admin.from('telegram_links').update({ quiz_day: today, quiz_right: n }).eq('user_id', u.user_id)
  await admin.rpc('coins_earn', { p_user: u.user_id, p_amount: 1, p_kind: 'tg_quiz', p_key: `tgquiz:${u.user_id}:${exId}:${today}` })
  if (n === 3) {
    await admin.rpc('streak_touch', { p_user: u.user_id })
    const { data: w } = await admin.from('wallets').select('streak').eq('user_id', u.user_id).maybeSingle()
    await tg('sendMessage', { chat_id: chatId, text: t.dayDone(w?.streak ?? 1) })
  }
}

async function onWord(cb: any, known: boolean, wordId: string) {
  const chatId = cb.message.chat.id
  const u = await userOf(chatId)
  const t = TXT[u?.lang ?? 'ru']
  if (u) {
    await admin.from('student_word_progress').upsert(
      { student_id: u.user_id, word_id: wordId, status: known ? 'known' : 'weak', last_seen: new Date().toISOString() },
      { onConflict: 'student_id,word_id' },
    )
  }
  await tg('answerCallbackQuery', { callback_query_id: cb.id, text: u ? (known ? t.knowOk : t.learnOk) : t.notLinked })
  // the word buttons are done; the quiz button stays
  await tg('editMessageReplyMarkup', {
    chat_id: chatId, message_id: cb.message.message_id,
    reply_markup: { inline_keyboard: [[{ text: t.quizBtn, callback_data: 'qz' }]] },
  }).catch(() => {})
}

async function sendWeekly(userId: string, chatId: number) {
  const since = new Date(Date.now() - 7 * 86400000).toISOString()
  const [{ count: answers }, { count: lessons }, { count: words }, { data: w }, { data: st }] = await Promise.all([
    admin.from('exercise_attempts').select('id', { count: 'exact', head: true }).eq('student_id', userId).gte('answered_at', since),
    admin.from('lesson_progress').select('lesson_id', { count: 'exact', head: true }).eq('student_id', userId).eq('status', 'completed').gte('completed_at', since),
    admin.from('student_word_progress').select('id', { count: 'exact', head: true }).eq('student_id', userId).eq('status', 'known').gte('last_seen', since),
    admin.from('wallets').select('streak, last_active_day, freezes').eq('user_id', userId).maybeSingle(),
    admin.from('user_settings').select('english_level, interface_language').eq('user_id', userId).maybeSingle(),
  ])
  if (!answers && !lessons && !words) return false // a quiet week: the evening reminder speaks for it
  const t = TXT[langOf(st?.interface_language)]
  const todayUtc = new Date().toISOString().slice(0, 10)
  const missed = w?.last_active_day ? Math.round((Date.parse(todayUtc) - Date.parse(w.last_active_day)) / 86400000) - 1 : 99
  const streak = w?.streak && missed <= (w.freezes ?? 0) ? w.streak : 0
  const lesson = await nextLesson(userId, st?.english_level ?? 'A1')
  await tg('sendMessage', {
    chat_id: chatId, text: t.weekly(answers ?? 0, lessons ?? 0, words ?? 0, streak),
    reply_markup: { inline_keyboard: [[{ text: t.go, web_app: { url: lesson ? `${SITE}/lesson/${lesson.id}?src=tg` : WEBAPP } }]] },
  })
  return true
}

async function onCallback(cb: any) {
  const d = String(cb.data ?? '')
  if (!cb.message) return tg('answerCallbackQuery', { callback_query_id: cb.id })
  if (d === 'qz') {
    await tg('answerCallbackQuery', { callback_query_id: cb.id })
    return sendQuiz(cb.message.chat.id)
  }
  const a = d.match(/^a:([0-9a-f-]{36}):(\d)$/)
  if (a) return onAnswer(cb, a[1], Number(a[2]))
  const w = d.match(/^w:([kl]):([0-9a-f-]{36})$/)
  if (w) return onWord(cb, w[1] === 'k', w[2])
  await tg('answerCallbackQuery', { callback_query_id: cb.id })
}

// ---------- sign in with Telegram ----------
const randomToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
let botName = ''
const botUsername = async () => (botName ||= (await tg('getMe', {})).username)

async function loginStart(body: Record<string, unknown>) {
  await admin.from('telegram_logins').delete().lt('created_at', new Date(Date.now() - 15 * 60000).toISOString())
  const token = randomToken()
  await admin.from('telegram_logins').insert({
    token, tz: validTz(body.tz), source: typeof body.source === 'string' ? body.source.slice(0, 60) : null,
    lang: typeof body.lang === 'string' ? body.lang.slice(0, 5) : null,
  })
  return json({ token, url: `https://t.me/${await botUsername()}?start=login_${token}` })
}

async function loginConfirm(m: any, token: string) {
  const { data: row } = await admin.from('telegram_logins').select('token, created_at, status').eq('token', token).maybeSingle()
  const fresh = row && row.status === 'pending' && Date.now() - Date.parse(row.created_at) < 15 * 60000
  if (!fresh) return say(m, (t) => t.loginBad)
  const name = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ').slice(0, 40) || m.from?.username || 'Telegram'
  await admin.from('telegram_logins').update({ status: 'confirmed', tg_id: m.from.id, tg_name: name, tg_username: m.from?.username ?? null }).eq('token', token)
  await say(m, (t) => t.loginOk, { reply_markup: { inline_keyboard: [[{ text: '🦊 EngLean', url: `${SITE}/?src=tg` }]] } })
}

/** The site polls this while the person is in Telegram. Once confirmed: the account (found by the Telegram id,
 *  or created) and a one-time token_hash the site exchanges for a session (verifyOtp, type magiclink). */
async function loginCheck(body: Record<string, unknown>) {
  const token = String(body.token ?? '')
  if (!/^[0-9a-f]{32}$/.test(token)) return json({ error: 'bad_request' }, 400)
  const { data: row } = await admin.from('telegram_logins').select('*').eq('token', token).maybeSingle()
  if (!row || Date.now() - Date.parse(row.created_at) > 15 * 60000) return json({ status: 'expired' })
  if (row.status !== 'confirmed') return json({ status: 'pending' })
  await admin.from('telegram_logins').delete().eq('token', token) // one use
  return signInTelegram(row)
}

/** The account of a Telegram user (found by the linked chat, or created) and a one-time token_hash for verifyOtp. */
async function signInTelegram(row: { tg_id: number; tg_name: string; tg_username: string | null; tz?: string | null; lang?: string | null; source?: string | null }) {
  let created = false
  let email: string
  const { data: link } = await admin.from('telegram_links').select('user_id').eq('chat_id', row.tg_id).maybeSingle()
  if (link) {
    const { data: u } = await admin.auth.admin.getUserById(link.user_id)
    if (!u?.user?.email) return json({ status: 'expired' })
    email = u.user.email
  } else {
    email = `tg${row.tg_id}@telegram.englean.app`
    const { data: made, error } = await admin.auth.admin.createUser({
      email, email_confirm: true, password: randomToken() + randomToken(),
      user_metadata: { full_name: row.tg_name, avatar: 'cat', interface_language: row.lang ?? 'ru', source: row.source ?? 'telegram', tg_id: row.tg_id },
    })
    let userId = made?.user?.id
    if (error) {
      // made earlier but the link row is gone: find the account by its address
      userId = (await findUserIdByEmail(email)) ?? undefined
      if (!userId) throw error
    } else created = true
    await admin.from('telegram_links').update({ chat_id: null }).eq('chat_id', row.tg_id)
    await admin.from('telegram_links').upsert({
      user_id: userId, chat_id: row.tg_id, tg_username: row.tg_username, linked_at: new Date().toISOString(),
      remind: true, ignored: 0, ...(row.tz ? { tz: row.tz } : {}),
    }, { onConflict: 'user_id' })
  }
  const { data: gen, error: genErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (genErr) throw genErr
  return json({ status: 'ok', token_hash: gen.properties.hashed_token, created })
}

// ---------- the Mini App (the site opened inside Telegram) ----------
const WEBAPP = `${SITE}/?src=tma`
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
async function hmac(key: ArrayBuffer | Uint8Array, data: string) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.sign('HMAC', k, new TextEncoder().encode(data))
}

/** Telegram signs the launch data with the bot token (core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app). */
async function webappLogin(body: Record<string, unknown>) {
  const params = new URLSearchParams(String(body.initData ?? ''))
  const hash = params.get('hash') ?? ''
  params.delete('hash')
  const check = [...params.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n')
  const secret = await hmac(new TextEncoder().encode('WebAppData'), TOKEN)
  if (!hash || hex(await hmac(new Uint8Array(secret), check)) !== hash) return json({ error: 'forbidden' }, 403)
  const age = Date.now() / 1000 - Number(params.get('auth_date') ?? 0)
  if (!(age < 86400)) return json({ status: 'expired' })
  const u = JSON.parse(params.get('user') ?? 'null')
  if (!u?.id) return json({ error: 'bad_request' }, 400)
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 40) || u.username || 'Telegram'
  const lang = String(u.language_code ?? '').slice(0, 2)
  return signInTelegram({
    tg_id: u.id, tg_name: name, tg_username: u.username ?? null, tz: validTz(body.tz),
    lang: ['ru', 'uk', 'en', 'de', 'es', 'fr', 'it', 'ja', 'pl', 'pt', 'zh'].includes(lang) ? lang : null, source: 'tma',
  })
}

async function findUserIdByEmail(email: string) {
  for (let page = 1; page <= 20; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    const u = data?.users?.find((x: any) => x.email === email)
    if (u) return u.id
    if (!data?.users?.length || data.users.length < 200) return null
  }
  return null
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
  return json({ url: `https://t.me/${await botUsername()}?start=${token}` })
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
  await tg('sendMessage', { chat_id: m.chat.id, text: TXT[langOf(st?.interface_language)].linked(row.remind_hour), reply_markup: { inline_keyboard: [[{ text: '🦊 EngLean', web_app: { url: WEBAPP } }]] } })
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
  if (text.startsWith('/words')) {
    const { data: cur } = await admin.from('telegram_links').select('words').eq('user_id', link.user_id).single()
    await admin.from('telegram_links').update({ words: !cur?.words }).eq('user_id', link.user_id)
    return say(m, (t) => (cur?.words ? t.wordsOff : t.wordsOn))
  }
  const h = Number(text.split(/\s+/)[1])
  if (!Number.isInteger(h) || h < 0 || h > 23) return say(m, (t) => t.timeHelp)
  await admin.from('telegram_links').update({ remind_hour: h, remind: true }).eq('user_id', link.user_id)
  return say(m, (t) => t.time(h))
}

// ---------- 2. Telegram updates ----------
async function onUpdate(u: any) {
  if (u.callback_query) return await onCallback(u.callback_query)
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
  const login = text.match(/^\/start\s+login_([0-9a-f]{32})$/)
  if (login) return await loginConfirm(m, login[1])
  const start = text.match(/^\/start\s+([0-9a-f]{32})$/)
  if (start) return await linkChat(m, start[1])
  if (/^\/quiz\b/.test(text)) return await sendQuiz(m.chat.id)
  if (/^\/(stop|remind|time|words)\b/.test(text)) return await reminderCommand(m, text)
  if (text.startsWith('/paysupport')) {
    await tg('sendMessage', { chat_id: m.chat.id, text: `Questions about a payment or a refund? Write to ${SUPPORT_EMAIL} and include the date of the payment. We answer within 2 working days.` })
  } else if (text.startsWith('/terms')) {
    await tg('sendMessage', { chat_id: m.chat.id, text: `Terms: ${SITE}/terms\nRefunds: ${SITE}/refund\nPrivacy: ${SITE}/privacy` })
  } else if (text.startsWith('/start') || m.chat.type === 'private') {
    await say(m, (t) => t.hello, { reply_markup: { inline_keyboard: [[{ text: '🦊 EngLean', web_app: { url: WEBAPP } }]] } })
  }
}

// ---------- 3. setup ----------
async function setup(req: Request) {
  const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/telegram-stars`
  await tg('setWebhook', { url, secret_token: await webhookSecret(), allowed_updates: ['message', 'pre_checkout_query', 'callback_query'] })
  // the button next to the message field opens EngLean inside Telegram
  await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'EngLean', web_app: { url: WEBAPP } } })
  await tg('setMyCommands', {
    commands: [
      { command: 'start', description: 'About the bot' },
      { command: 'quiz', description: 'A quick English quiz' },
      { command: 'words', description: 'Word of the day on/off' },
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
    if (new URL(req.url).searchParams.get('remind') === '1') return await hourly()

    const secret = req.headers.get('X-Telegram-Bot-Api-Secret-Token')
    if (secret !== null) {
      if (secret !== (await webhookSecret())) return json({ error: 'forbidden' }, 403)
      await onUpdate(await req.json())
      return json({ ok: true })
    }
    const body = await req.json().catch(() => ({}))
    if (body.action === 'invoice') return await createInvoice(req, body)
    if (body.action === 'link') return await createLink(req, body)
    if (body.action === 'login_start') return await loginStart(body)
    if (body.action === 'login_check') return await loginCheck(body)
    if (body.action === 'webapp_login') return await webappLogin(body)
    return json({ error: 'bad_request' }, 400)
  } catch (e) {
    console.error('telegram-stars failed', e)
    return json({ error: 'failed' }, 500)
  }
})
