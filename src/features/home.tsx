import { useTranslation } from 'react-i18next'
import * as api from '../lib/api'
import { useAuth } from '../lib/auth'
import { Lean, LeanSays, type LeanPose } from '../lib/lean'
import { Button } from '../lib/ui'
import * as I from '../lib/icons'
import { LeanAsks, LeanDaily } from './daily'
import { Garland, SnowCap, daysToNewYear, isNewYearSeason } from '../lib/season'
import { NextStep } from './nextStep'
import { TelegramReminders } from './telegram'
import { InstallApp } from './install'

/* ============================================================
   The home page: a landing for guests, a small dashboard for signed-in learners.
   Lean greets both.
   ============================================================ */

export function Landing({ go, count }: { go: (v: string) => void; count: number }) {
  const { t } = useTranslation()
  const features: { icon: I.Icon; key: string; view: string }[] = [
    { icon: I.IconLessons, key: 'lessons', view: 'study' },
    { icon: I.IconTasks, key: 'tasks', view: 'lessons' },
    { icon: I.IconPractice, key: 'practice', view: 'practice' },
    { icon: I.IconLean, key: 'ai', view: 'signup' },
    { icon: I.IconBoards, key: 'boards', view: 'login' },
    { icon: I.IconFamily, key: 'family', view: 'login' },
  ]
  const faq = ['free', 'age', 'teacher', 'level'] as const
  return (
    <>
      {/* hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-6 px-6 pt-6 pb-16 md:gap-10 md:grid-cols-[1.2fr_1fr] md:pt-16">
        <div className="text-center md:text-left">
          {isNewYearSeason() && <NewYearPill />}
          <span className="inline-block rounded-full border border-line bg-paper px-4 py-1 font-body text-sm text-mute">{t('home.tagline')}</span>
          <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.02] sm:text-6xl">
            {t('home.titleLine1')}
            <br />
            <span className="italic text-plum">{t('home.titleLine2')}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-mute md:mx-0">{t('home.subtitle')}</p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row md:justify-start">
            <Button onClick={() => go('placement')} className="w-full px-8 py-4 text-lg sm:w-auto">
              📈 {t('landing.ctaTest')}
            </Button>
            <Button variant="soft" onClick={() => go('signup')} className="w-full sm:w-auto">
              {t('landing.startFree')}
            </Button>
          </div>
          <button onClick={() => go('lessons')} className="mt-4 font-body text-sm font-semibold text-plum underline-offset-4 hover:underline">
            {t('landing.tryTask')} →
          </button>
          <p className="mt-5 font-body text-sm text-mute/80">{t('home.available', { count })}</p>
        </div>
        <div className="relative mx-auto flex flex-col items-center">
          <div className="absolute inset-x-6 top-10 bottom-4 -z-10 rounded-[3rem] bg-gradient-to-br from-honey/40 via-blush/40 to-mist/60 dark:from-[#7a5fd0]/35 dark:via-blush/60 dark:to-mist/80" />
          <div className="lean-pop relative mb-2 rounded-2xl border border-line bg-paper px-5 py-3 font-display text-xl shadow-[0_8px_24px_-16px_rgba(47,42,51,0.5)]">
            <SnowCap seed={2} />
            {t('landing.hi')}
          </div>
          <Lean pose="front" size={340} motion="breathe" className="max-h-[38vw] md:max-h-none" />
        </div>
      </section>

      {/* what's inside */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <h2 className="text-center font-display text-3xl font-semibold sm:text-4xl">{t('landing.insideTitle')}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <button key={f.key} onClick={() => go(f.view)} className="group relative rounded-3xl border border-line bg-paper p-6 text-left transition hover:-translate-y-0.5 hover:border-plum/40 hover:shadow-[0_16px_40px_-28px_rgba(47,42,51,0.6)]">
              {i % 2 === 0 && <SnowCap seed={i + 11} className="inset-x-5 w-[calc(100%-2.5rem)]" />}
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cream text-2xl text-plum"><f.icon /></span>
              <h3 className="mt-4 font-display text-xl font-semibold">{t(`landing.f.${f.key}.title` as 'landing.f.lessons.title')}</h3>
              <p className="mt-1.5 text-mute">{t(`landing.f.${f.key}.text` as 'landing.f.lessons.text')}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Lean's pitch */}
      <section className="mx-auto max-w-5xl px-6 pb-16">
        <div className="relative flex flex-col items-center gap-6 rounded-[2rem] bg-graphite p-8 text-chalk sm:flex-row sm:p-10">
          <SnowCap seed={9} className="inset-x-8 w-[calc(100%-4rem)]" />
          <Garland className="absolute inset-x-10 top-3 h-5" count={20} />
          <Lean pose="sly" size={150} motion="breathe" />
          <div>
            <h2 className="font-display text-3xl font-semibold">{t('landing.leanTitle')}</h2>
            <p className="mt-2 max-w-xl text-chalk/80">{t('landing.leanText')}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button onClick={() => go('pricing')}>{t('landing.seePricing')}</Button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-6 pb-20">
        <h2 className="text-center font-display text-3xl font-semibold">{t('landing.faqTitle')}</h2>
        <div className="mt-6 space-y-3">
          {faq.map((k) => (
            <details key={k} className="group rounded-2xl border border-line bg-paper p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                {t(`landing.faq.${k}.q` as 'landing.faq.free.q')}
                <span className="text-plum transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-mute">{t(`landing.faq.${k}.a` as 'landing.faq.free.a')}</p>
            </details>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-center gap-4 text-center">
          <LeanSays pose="happy" size={90}>{t('landing.finalCall')}</LeanSays>
          <Button onClick={() => go('signup')} className="px-8 py-4 text-lg">
            {t('landing.startFree')}
          </Button>
        </div>
      </section>
    </>
  )
}

/** Signed-in home: Lean's greeting, streak and coins, the next lesson, homework. */
export function Dashboard({
  go,
  wallet,
  homework,
  openLesson,
}: {
  go: (v: string) => void
  wallet: api.Wallet
  homework: React.ReactNode
  openLesson: (id: string) => void
}) {
  const { t } = useTranslation()
  const { profile, settings } = useAuth()
  const h = new Date().getHours()
  const part = h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : h < 23 ? 'evening' : 'night'
  const streak = api.liveStreak(wallet)
  const pose: LeanPose = streak >= 3 ? 'happy' : part === 'night' ? 'sly' : 'neutral'
  const name = profile?.full_name ?? ''

  const tiles: { icon: I.Icon; view: string; label: string }[] = [
    { icon: I.IconLessons, view: 'study', label: t('nav.lessons') },
    { icon: I.IconTasks, view: 'lessons', label: t('nav.tasks') },
    { icon: I.IconPractice, view: 'practice', label: t('nav.practice') },
    { icon: I.IconCards, view: 'flashcards', label: t('nav.flashcards') },
    { icon: I.IconLean, view: 'ai', label: t('nav.ai') },
  ]

  return (
    <section className="mx-auto max-w-5xl px-6 pt-6 pb-16">
      <div className="relative flex flex-col gap-6 rounded-[2rem] bg-gradient-to-br from-cream via-paper to-mist/60 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <SnowCap seed={3} className="inset-x-6 w-[calc(100%-3rem)]" />
        <LeanSays pose={pose} size={110}>
          <span className="font-display text-xl font-semibold">{t(`dash.hello.${part}` as 'dash.hello.morning', { name })}</span>
          <br />
          <span className="text-mute">{streak >= 7 ? t('dash.keepStreakLong', { n: streak }) : streak > 0 ? t('dash.keepStreak', { n: streak }) : t('dash.startStreak')}</span>
        </LeanSays>
        <div className="flex gap-3 self-center">
          <Stat icon={<I.IconStreak className="text-warn" />} value={streak} label={t('dash.streak')} />
          <Stat icon={<I.IconCoin />} value={wallet.balance} label={t('dash.coins')} onClick={() => go('shop')} />
        </div>
      </div>

      <div className="mt-6 space-y-6">
        <NextStep level={settings.english_level || 'A1'} open={openLesson} title="continue" />
        <TelegramReminders variant="card" />
        <InstallApp variant="card" />
        <NewYearCard />
        <LeanAsks />
        <LeanDaily />
      </div>

      <div className="mt-6">{homework}</div>

      <button
        onClick={() => go('placement')}
        className="mt-3 block w-full rounded-2xl border border-dashed border-line px-4 py-3 text-center text-sm font-semibold text-plum transition hover:border-plum/40"
      >
        📈 {t('placement.cta')}
      </button>

      <Garland className="relative mt-4 h-5" count={16} />
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map((x, i) => (
          <button key={x.view} onClick={() => go(x.view)} className="relative rounded-2xl border border-line bg-paper p-4 text-left font-semibold transition hover:border-plum/40">
            {i % 3 === 0 && <SnowCap seed={i + 7} className="inset-x-2 w-[calc(100%-1rem)]" />}
            <span className="block text-2xl text-plum"><x.icon /></span>
            <span className="mt-2 block">{x.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

/* ---------------- New Year (1 Dec – 14 Jan) ---------------- */

/** Countdown to New Year on the dashboard; after midnight it turns into a greeting. */
function NewYearCard() {
  const { t } = useTranslation()
  if (!isNewYearSeason()) return null
  const days = daysToNewYear()
  const now = new Date()
  const year = days > 0 ? now.getFullYear() + 1 : now.getFullYear()
  const title = days > 1 ? t('season.daysLeft', { count: days }) : days === 1 ? t('season.eve') : t('season.happy', { year })
  const text = days > 1 ? t('season.countdownText', { year }) : days === 1 ? t('season.eveText') : t('season.happyText')
  return (
    <div className="relative flex items-center gap-4 rounded-3xl border border-line bg-gradient-to-br from-honey/35 via-blush/35 to-mist/60 p-5">
      <SnowCap seed={5} />
      <span aria-hidden="true" className="pointer-events-none absolute right-3 bottom-1 text-6xl opacity-30 select-none">🎄</span>
      {days > 1 ? (
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-paper font-display text-3xl font-semibold text-plum shadow-sm">{days}</span>
      ) : (
        <Lean pose="happy" size={64} motion="breathe" />
      )}
      <div className="relative">
        <p className="font-display text-xl font-semibold">{title}</p>
        <p className="mt-0.5 text-sm text-ink/75">{text}</p>
      </div>
    </div>
  )
}

/** The same countdown as a small badge on the landing page. */
function NewYearPill() {
  const { t } = useTranslation()
  const days = daysToNewYear()
  const year = days > 0 ? new Date().getFullYear() + 1 : new Date().getFullYear()
  const label = days > 1 ? t('season.daysLeft', { count: days }) : days === 1 ? t('season.eve') : t('season.happy', { year })
  return <span className="mb-2 inline-block rounded-full bg-gradient-to-r from-honey/50 to-blush/60 px-4 py-1 font-body text-sm font-semibold text-ink md:mr-2">🎄 {label}</span>
}

function Stat({ icon, value, label, onClick }: { icon: React.ReactNode; value: number; label: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} disabled={!onClick} className="min-w-24 rounded-2xl border border-line bg-paper px-4 py-3 text-center">
      <span className="block font-display text-2xl font-semibold">
        {icon} {value}
      </span>
      <span className="text-xs text-mute">{label}</span>
    </button>
  )
}

/** Unknown address: Lean got lost. */
export function NotFound({ onHome }: { onHome: () => void }) {
  const { t } = useTranslation()
  return (
    <section className="mx-auto flex max-w-md flex-col items-center px-6 pt-16 pb-24 text-center">
      <Lean pose="lying" size={130} motion="breathe" />
      <p className="mt-6 font-display text-6xl font-semibold text-plum">404</p>
      <h1 className="mt-2 font-display text-3xl font-semibold">{t('notFound.title')}</h1>
      <p className="mt-2 text-mute">{t('notFound.text')}</p>
      <Button onClick={onHome} className="mt-6">
        {t('notFound.home')}
      </Button>
    </section>
  )
}
