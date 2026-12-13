// Light / dark theme. "system" follows the device. The choice lives on this device (localStorage);
// index.html applies it before the first paint, so the page never flashes the wrong colours.
import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark' | 'system'
export const THEMES: Theme[] = ['light', 'dark', 'system']
const KEY = 'englean.theme'
const BAR = { light: '#f6efe6', dark: '#17131d' } // browser bar colour (meta theme-color)

const media = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null)

function stored(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let theme: Theme = typeof window !== 'undefined' ? stored() : 'system'
const listeners = new Set<() => void>()

export const isDark = (t: Theme = theme) => t === 'dark' || (t === 'system' && !!media()?.matches)

function apply() {
  if (typeof document === 'undefined') return
  const dark = isDark()
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? BAR.dark : BAR.light)
  listeners.forEach((l) => l())
  window.dispatchEvent(new Event('englean:theme')) // the Telegram Mini App repaints its header
}

export function setTheme(t: Theme) {
  theme = t
  try {
    if (t === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, t)
  } catch {
    /* private mode: works for this visit */
  }
  apply()
}

/** Flip between light and dark (the header button). */
export const toggleTheme = () => setTheme(isDark() ? 'light' : 'dark')

if (typeof window !== 'undefined') {
  apply()
  media()?.addEventListener?.('change', () => theme === 'system' && apply())
}

const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

/** The chosen theme and whether the page is dark right now. */
export function useTheme() {
  const dark = useSyncExternalStore(subscribe, () => isDark(), () => false)
  const chosen = useSyncExternalStore(subscribe, () => theme, () => 'system' as Theme)
  return { theme: chosen, dark }
}
