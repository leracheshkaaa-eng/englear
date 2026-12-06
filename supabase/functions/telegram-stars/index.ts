// EngLean payments with Telegram Stars (XTR) — one function, three callers:
//   1. the site (POST {action:'invoice', product}, user JWT): creates a star_orders row and returns a
//      t.me invoice link (monthly plans become Telegram Star subscriptions, renewed every 30 days);
//   2. Telegram (POST update, X-Telegram-Bot-Api-Secret-Token): checks the order on pre_checkout_query,
//      credits it on successful_payment (stars_fulfill), answers /start, /paysupport, /terms;
//   3. setup (GET ?setup=1): points the bot's webhook here and sets its command list. Harmless to repeat.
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

  const text = String(m.text ?? '')
  if (text.startsWith('/paysupport')) {
    await tg('sendMessage', { chat_id: m.chat.id, text: `Questions about a payment or a refund? Write to ${SUPPORT_EMAIL} and include the date of the payment. We answer within 2 working days.` })
  } else if (text.startsWith('/terms')) {
    await tg('sendMessage', { chat_id: m.chat.id, text: `Terms: ${SITE}/terms\nRefunds: ${SITE}/refund\nPrivacy: ${SITE}/privacy` })
  } else if (text.startsWith('/start') || m.chat.type === 'private') {
    await tg('sendMessage', {
      chat_id: m.chat.id,
      text: 'Hi! I am the EngLean payment bot. To buy coins or a Plus plan, open the shop on englean.app and choose "Pay with Telegram Stars" — I will send you the invoice.',
      reply_markup: { inline_keyboard: [[{ text: 'Open EngLean', url: SITE }]] },
    })
  }
}

// ---------- 3. setup ----------
async function setup(req: Request) {
  const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/telegram-stars`
  await tg('setWebhook', { url, secret_token: await webhookSecret(), allowed_updates: ['message', 'pre_checkout_query'] })
  await tg('setMyCommands', {
    commands: [
      { command: 'start', description: 'About the bot' },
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

    const secret = req.headers.get('X-Telegram-Bot-Api-Secret-Token')
    if (secret !== null) {
      if (secret !== (await webhookSecret())) return json({ error: 'forbidden' }, 403)
      await onUpdate(await req.json())
      return json({ ok: true })
    }
    const body = await req.json().catch(() => ({}))
    if (body.action === 'invoice') return await createInvoice(req, body)
    return json({ error: 'bad_request' }, 400)
  } catch (e) {
    console.error('telegram-stars failed', e)
    return json({ error: 'failed' }, 500)
  }
})
