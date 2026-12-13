import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../lib/api'
import { useAuth } from '../lib/auth'
import { firstSource } from '../lib/config'

const HIDE_KEY = 'englean.tgCardHidden'

/** Daily reminders from the Telegram bot.
 *  `card` (dashboard, after a lesson): an offer to connect, hidden once connected or dismissed.
 *  `settings`: the connection status, on/off and the hour. */
export function TelegramReminders({ variant, afterLesson = false }: { variant: 'card' | 'settings'; afterLesson?: boolean }) {
  const { t } = useTranslation()
  const { userId } = useAuth()
  const [link, setLink] = useState<api.TelegramLink | null | undefined>(undefined)
  const [url, setUrl] = useState('')
  const [clicked, setClicked] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hidden, setHidden] = useState(() => {
    try {
      return variant === 'card' && !!localStorage.getItem(HIDE_KEY)
    } catch {
      return false
    }
  })
  const linked = !!link?.chat_id

  useEffect(() => {
    if (!userId || hidden) return
    let alive = true
    api.myTelegram(userId).then((l) => alive && setLink(l)).catch(() => alive && setLink(null))
    return () => {
      alive = false
    }
  }, [userId, hidden])

  // a fresh link is ready before the tap, so it opens as a plain link (popups after an await get blocked on phones)
  useEffect(() => {
    if (link === undefined || linked || hidden) return
    api.telegramLinkUrl().then(setUrl).catch(() => setFailed(true))
  }, [link === undefined, linked, hidden])

  // back from Telegram: check whether Start was pressed
  useEffect(() => {
    if (!clicked || linked || !userId) return
    const check = () => {
      if (document.visibilityState === 'visible') api.myTelegram(userId).then(setLink).catch(() => {})
    }
    const timer = setInterval(check, 4000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [clicked, linked, userId])

  if (!userId || hidden || link === undefined) return null

  if (linked && variant === 'card') {
    return clicked ? <p className="rounded-2xl bg-lilac/60 px-4 py-3 text-sm font-semibold text-plum-deep">✅ {t('tg.done', { hour: link!.remind_hour })}</p> : null
  }

  if (linked && link) {
    const update = (patch: { remind?: boolean; remind_hour?: number; words?: boolean; weekly?: boolean }) => {
      setLink({ ...link, ...patch })
      api.setTelegramReminders(userId, patch).catch(() => api.myTelegram(userId).then(setLink))
    }
    return (
      <div className="space-y-3">
        <p className="text-sm">✅ {t('tg.linkedAs', { name: link.tg_username ? '@' + link.tg_username : 'Telegram' })}</p>
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={link.remind} onChange={(e) => update({ remind: e.target.checked })} className="h-5 w-5 accent-plum" />
          {t('tg.remindOn')}
        </label>
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={link.words} onChange={(e) => update({ words: e.target.checked })} className="h-5 w-5 accent-plum" />
          {t('tg.wordsOn')}
        </label>
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={link.weekly} onChange={(e) => update({ weekly: e.target.checked })} className="h-5 w-5 accent-plum" />
          {t('tg.weeklyOn')}
        </label>
        {link.remind && (
          <label className="flex items-center gap-3 text-sm">
            {t('tg.hourLabel')}
            <select value={link.remind_hour} onChange={(e) => update({ remind_hour: Number(e.target.value) })} className="rounded-xl border border-line bg-paper px-3 py-2">
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    )
  }

  const button = (
    <a
      href={url || undefined}
      target="_blank"
      rel="noopener"
      onClick={() => setClicked(true)}
      aria-disabled={!url}
      className={`inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#2AABEE] px-6 py-3 font-body font-semibold text-white transition hover:brightness-105 sm:w-auto ${url ? '' : 'pointer-events-none opacity-60'}`}
    >
      <TelegramIcon />
      {t('tg.connect')}
    </a>
  )

  if (variant === 'settings') {
    return (
      <div className="space-y-3">
        <p className="text-sm text-mute">{t('tg.text')}</p>
        {button}
        {clicked && <p className="text-sm text-plum">{t('tg.waiting')}</p>}
        {failed && <p className="text-sm text-warn">{t('tg.error')}</p>}
      </div>
    )
  }

  if (failed) return null
  return (
    <div className="relative rounded-3xl border border-line bg-gradient-to-br from-[#2AABEE]/10 via-paper to-paper p-5">
      <p className="font-display text-xl font-semibold">🔔 {afterLesson ? t('tg.afterLessonTitle') : t('tg.title')}</p>
      <p className="mt-1 text-sm text-mute">{t('tg.text')}</p>
      <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row">
        {button}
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
          className="font-body text-sm text-mute hover:underline"
        >
          {t('tg.later')}
        </button>
      </div>
      {clicked && <p className="mt-3 text-sm text-plum">{t('tg.waiting')}</p>}
    </div>
  )
}

/** "Sign in with Telegram" on the login screen: the bot confirms who it is, this tab picks up the session. */
export function TelegramLogin({ onDone }: { onDone: (created: boolean) => void }) {
  const { t, i18n } = useTranslation()
  const [start, setStart] = useState<{ token: string; url: string } | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [err, setErr] = useState('')

  // the link is ready before the tap, so phones open it as a plain link
  const fresh = () => {
    setStart(null)
    api.telegramLoginStart(firstSource(), i18n.language).then(setStart).catch(() => setErr(t('tg.error')))
  }
  useEffect(fresh, [])

  useEffect(() => {
    if (!waiting || !start) return
    let alive = true
    const poll = async () => {
      try {
        const r = await api.telegramLoginCheck(start.token)
        if (!alive) return
        if (r === 'expired') {
          setWaiting(false)
          fresh()
        } else if (r !== 'pending') {
          alive = false
          onDone(r.created)
        }
      } catch {
        /* try again on the next tick */
      }
    }
    const timer = setInterval(poll, 2500)
    document.addEventListener('visibilitychange', poll)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [waiting, start])

  return (
    <div>
      <a
        href={start?.url}
        target="_blank"
        rel="noopener"
        onClick={() => setWaiting(true)}
        aria-disabled={!start}
        className={`flex w-full items-center justify-center gap-2 rounded-full bg-[#2AABEE] px-6 py-3 font-body font-semibold text-white transition hover:brightness-105 ${start ? '' : 'pointer-events-none opacity-60'}`}
      >
        <TelegramIcon />
        {t('auth.telegram')}
      </a>
      {waiting && <p className="mt-2 text-center text-sm text-plum">{t('auth.telegramWaiting')}</p>}
      {err && <p className="mt-2 text-center text-sm text-warn">{err}</p>}
    </div>
  )
}

function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M21.9 4.3 18.6 19.8c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.3 1.1 11.8c-1.1-.3-1.1-1.1.2-1.6L20.5 2.8c.9-.3 1.7.2 1.4 1.5z" />
    </svg>
  )
}
