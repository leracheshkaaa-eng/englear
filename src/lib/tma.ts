// EngLean as a Telegram Mini App: the bot's menu button (and its message buttons) open the site inside Telegram.
// Telegram puts signed launch data in the address (#tgWebAppData=…). We keep it for this visit, load Telegram's
// script, and sign the person in with it (the telegram-stars function checks the signature) before the first render.
import { supabase, SUPABASE_URL } from './supabase'
import { publicAnonKey } from '../../utils/supabase/info'
import { isDark } from './theme'

type WebApp = {
  initData: string
  version: string
  ready: () => void
  expand: () => void
  isVersionAtLeast: (v: string) => boolean
  setHeaderColor: (c: string) => void
  setBackgroundColor: (c: string) => void
  disableVerticalSwipes?: () => void
  openInvoice: (url: string, cb?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void) => void
  openLink: (url: string) => void
}

const KEY = 'englean.tma'

function launchData(): string {
  try {
    const fromHash = new URLSearchParams(location.hash.slice(1)).get('tgWebAppData')
    if (fromHash) {
      sessionStorage.setItem(KEY, fromHash)
      return fromHash
    }
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

/** Opened inside Telegram as a Mini App. */
export const inTelegram = typeof window !== 'undefined' && !!launchData()

export const webApp = (): WebApp | null => (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp ?? null

function loadScript(): Promise<void> {
  return new Promise((resolve) => {
    const s = document.createElement('script')
    s.src = 'https://telegram.org/js/telegram-web-app.js'
    s.onload = () => resolve()
    s.onerror = () => resolve()
    document.head.appendChild(s)
    setTimeout(resolve, 4000) // a slow network must not keep the page blank
  })
}

/** Paint the Telegram header and background in the site's colours (light or dark). */
export function paintTelegram() {
  const w = webApp()
  if (!w?.isVersionAtLeast?.('6.1')) return
  const c = isDark() ? '#17131d' : '#f6efe6'
  try {
    w.setHeaderColor(c)
    w.setBackgroundColor(c)
  } catch {
    /* older Telegram */
  }
}

/** Before the first render: Telegram's script, full height, colours, and a session for the Telegram account. */
export async function startTelegram() {
  if (!inTelegram) return
  await loadScript()
  const w = webApp()
  try {
    w?.expand()
    // a downward swipe in a long lesson must scroll the page, not close the app
    if (w?.isVersionAtLeast('7.7')) w.disableVerticalSwipes?.()
  } catch {
    /* older Telegram */
  }
  paintTelegram()
  window.addEventListener('englean:theme', paintTelegram)
  const initData = w?.initData || launchData()
  const { data } = await supabase.auth.getSession()
  if (data.session || !initData) return
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/telegram-stars`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: publicAnonKey },
      body: JSON.stringify({ action: 'webapp_login', initData, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    })
    const r = await res.json()
    if (r.status === 'ok') await supabase.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' })
  } catch {
    /* the person can still sign in on the login screen */
  }
}

/** Telegram hides its loading screen once the page is drawn. */
export function telegramReady() {
  try {
    webApp()?.ready()
  } catch {
    /* not in Telegram */
  }
}

/** Pay a Stars invoice without leaving the Mini App. Resolves with Telegram's status. */
export function openInvoice(url: string): Promise<'paid' | 'cancelled' | 'failed' | 'pending'> {
  return new Promise((resolve) => {
    const w = webApp()
    if (!w) return resolve('failed')
    w.openInvoice(url, resolve)
  })
}
