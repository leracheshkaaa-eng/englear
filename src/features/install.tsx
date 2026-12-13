import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { install, useInstallWay } from '../lib/pwa'
import { inTelegram } from '../lib/tma'

const HIDE_KEY = 'englean.installHidden'

/** "EngLean on your home screen". `card` (dashboard): dismissible; `settings`: always there while it can be installed.
 *  Android and desktop Chrome get a button; iPhone gets the two Share-menu steps. Nothing once installed. */
export function InstallApp({ variant }: { variant: 'card' | 'settings' }) {
  const { t } = useTranslation()
  const way = useInstallWay()
  const [done, setDone] = useState(false)
  const [hidden, setHidden] = useState(() => {
    try {
      return variant === 'card' && !!localStorage.getItem(HIDE_KEY)
    } catch {
      return false
    }
  })

  if (inTelegram || hidden) return null
  if (done) return <p className="rounded-2xl bg-lilac/60 px-4 py-3 text-sm font-semibold text-plum-deep">✅ {t('app.done')}</p>
  if (!way) return null

  const body =
    way === 'prompt' ? (
      <button
        type="button"
        onClick={() => install().then(setDone)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-plum px-6 py-3 font-body font-semibold text-paper transition hover:brightness-110 sm:w-auto"
      >
        📲 {t('app.button')}
      </button>
    ) : (
      <ol className="space-y-2 text-sm">
        <li className="flex items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-plum text-xs font-bold text-paper">1</span>
          <span>
            {t('app.iosStep1')} <ShareIcon />
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-plum text-xs font-bold text-paper">2</span>
          <span>{t('app.iosStep2')}</span>
        </li>
      </ol>
    )

  if (variant === 'settings') {
    return (
      <div className="mb-6 space-y-3 rounded-2xl border border-line bg-paper p-6">
        <p className="font-body font-semibold">📱 {t('app.settingsTitle')}</p>
        <p className="text-sm text-mute">{t('app.text')}</p>
        {body}
      </div>
    )
  }
  return (
    <div className="rounded-3xl border border-line bg-gradient-to-br from-lilac/50 via-paper to-paper p-5">
      <p className="font-display text-xl font-semibold">📱 {t('app.title')}</p>
      <p className="mt-1 text-sm text-mute">{t('app.text')}</p>
      <div className="mt-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        {body}
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(HIDE_KEY, '1')
            } catch {
              /* no storage */
            }
            setHidden(true)
          }}
          className="self-center font-body text-sm text-mute hover:underline"
        >
          {t('app.later')}
        </button>
      </div>
    </div>
  )
}

/** The iOS Share icon (a square with an arrow up), so the person knows which button to look for. */
function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 -translate-y-0.5 stroke-[#007AFF]" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  )
}
