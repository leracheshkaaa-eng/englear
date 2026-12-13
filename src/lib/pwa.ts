// "Install EngLean" on the home screen. Chrome/Edge/Android give an install prompt (beforeinstallprompt), which
// fires early, so it is caught at start-up (initPwa in main.tsx) and kept here until a button asks for it.
// iPhone/iPad have no prompt: the person adds the site from the Share menu, so the page shows the steps.
import { useSyncExternalStore } from 'react'

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallPrompt | null = null
let installed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)

export const isIos = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

/** Instagram, Facebook, TikTok… open links in their own browser, where "Add to Home Screen" is missing. */
export const isInAppBrowser = () => typeof navigator !== 'undefined' && /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Bytedance|Telegram/i.test(navigator.userAgent)

export function initPwa() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallPrompt
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    emit()
  })
  // the service worker makes the site installable; only on the real site (in dev it would get in the way of reloads)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
  }
}

/** 'prompt': a button can install it; 'ios': show the Share-menu steps; null: nothing to offer here. */
export type InstallWay = 'prompt' | 'ios' | null
function way(): InstallWay {
  if (installed || isStandalone()) return null
  if (deferred) return 'prompt'
  if (isIos() && !isInAppBrowser()) return 'ios'
  return null
}

const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))
export const useInstallWay = () => useSyncExternalStore(subscribe, way, () => null)

/** Shows the browser's install dialog. True if the person installed it. */
export async function install(): Promise<boolean> {
  const p = deferred
  if (!p) return false
  deferred = null
  await p.prompt()
  const { outcome } = await p.userChoice
  if (outcome === 'accepted') installed = true
  emit()
  return outcome === 'accepted'
}
