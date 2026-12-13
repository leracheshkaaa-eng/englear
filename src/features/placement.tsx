import { useEffect, useMemo, useState } from 'react'
import * as api from '../lib/api'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/auth'
import { CEFR_LEVELS, PLACEMENT_KEY, PLACEMENT_RESULT_KEY, type CefrLevel } from '../lib/config'
import { LeanSays } from '../lib/lean'
import { Badge, Button } from '../lib/ui'
import { openGrammarTopic } from './study'
import { ShareResult } from './shareResult'
import { NextStep } from './nextStep'

/* ============================================================
   Placement test: an optional, short check of the learner's level.
   Five questions per level from A1 to C2, in order. A level is passed with 3 of 5;
   the test stops at the first level that is not passed, so beginners finish in a minute
   and nobody sees questions far above their level. The result is the last level passed.
   A guest's result is kept in this browser and saved to the account after signing in.
   ============================================================ */

/** `topic` is a grammar topic code; questions without one check vocabulary. */
type Q = { q: string; options: string[]; answer: string; topic?: string }

// The first option is the right one; options are shuffled when the test starts.
const QUESTIONS: Record<CefrLevel, Q[]> = {
  A1: [
    { q: 'She ___ a teacher.', options: ['is', 'are', 'am'], answer: 'is', topic: 'to-be' },
    { q: 'I ___ coffee every morning.', options: ['drink', 'drinks', 'drinking'], answer: 'drink', topic: 'present-simple' },
    { q: 'There ___ two cats in the garden.', options: ['are', 'is', 'be'], answer: 'are', topic: 'there-is-are' },
    { q: 'Where ___ you from?', options: ['are', 'is', 'do'], answer: 'are', topic: 'to-be' },
    { q: 'This is my sister. ___ name is Anna.', options: ['Her', 'She', 'His'], answer: 'Her', topic: 'possessive-adjectives' },
  ],
  A2: [
    { q: 'Yesterday we ___ to the beach.', options: ['went', 'go', 'have gone'], answer: 'went', topic: 'past-simple' },
    { q: 'My brother is ___ than me.', options: ['taller', 'more tall', 'tallest'], answer: 'taller', topic: 'comparatives' },
    { q: 'Look outside! It ___.', options: ['is raining', 'rains', 'rain'], answer: 'is raining', topic: 'present-continuous' },
    { q: 'We don’t have ___ milk left.', options: ['any', 'some', 'many'], answer: 'any', topic: 'some-any' },
    { q: 'I’m ___ to visit my grandparents next weekend.', options: ['going', 'will', 'go'], answer: 'going', topic: 'going-to' },
  ],
  B1: [
    { q: 'I ___ in this city since 2018.', options: ['have lived', 'live', 'am living'], answer: 'have lived', topic: 'present-perfect' },
    { q: 'If it rains tomorrow, we ___ at home.', options: ['will stay', 'would stay', 'stayed'], answer: 'will stay', topic: 'first-conditional' },
    { q: 'The old bridge ___ in 1890.', options: ['was built', 'built', 'has built'], answer: 'was built', topic: 'passive-basic' },
    { q: 'When I was a child, I ___ play outside every day.', options: ['used to', 'use to', 'was used to'], answer: 'used to', topic: 'used-to' },
    { q: 'Can you do me a ___? I need help with this box.', options: ['favor', 'help', 'service'], answer: 'favor' },
  ],
  B2: [
    { q: 'If I had known about the party, I ___.', options: ['would have come', 'would come', 'had come'], answer: 'would have come', topic: 'third-conditional' },
    { q: 'By the time we arrived, the movie ___.', options: ['had already started', 'already started', 'has already started'], answer: 'had already started', topic: 'past-perfect' },
    { q: 'He must ___ his keys at work — they’re not here.', options: ['have left', 'leave', 'left'], answer: 'have left', topic: 'modals-deduction' },
    { q: 'I wish I ___ more free time.', options: ['had', 'have', 'will have'], answer: 'had', topic: 'wish' },
    { q: 'The meeting was ___ because the manager was sick.', options: ['called off', 'called up', 'called out'], answer: 'called off' },
  ],
  C1: [
    { q: 'Not only ___ late, but he also forgot the documents.', options: ['was he', 'he was', 'he has been'], answer: 'was he', topic: 'inversion' },
    { q: '___ the bad weather, the festival was a great success.', options: ['Despite', 'Although', 'However'], answer: 'Despite', topic: 'concession' },
    { q: 'The new factory is expected ___ hundreds of jobs.', options: ['to create', 'creating', 'that it creates'], answer: 'to create', topic: 'passive-reporting' },
    { q: 'You ___ have bought milk — we already had two bottles.', options: ['needn’t', 'mustn’t', 'couldn’t'], answer: 'needn’t', topic: 'past-modals' },
    { q: 'Her argument was so ___ that nobody could disagree.', options: ['compelling', 'compulsory', 'complacent'], answer: 'compelling' },
  ],
  C2: [
    { q: 'Little ___ that this decision would change everything.', options: ['did they realize', 'they realized', 'they did realize'], answer: 'did they realize', topic: 'inversion' },
    { q: 'The proposal, ___ merits were obvious, was nonetheless rejected.', options: ['whose', 'which', 'whom'], answer: 'whose', topic: 'relative-clauses' },
    { q: 'It’s high time we ___ something about the noise.', options: ['did', 'do', 'will do'], answer: 'did', topic: 'subjunctive' },
    { q: 'Nobody believed the minister’s ___ promises anymore.', options: ['hollow', 'hallowed', 'harrowing'], answer: 'hollow' },
    { q: 'After months of talks, the two sides finally ___ an agreement.', options: ['hammered out', 'ironed in', 'nailed off'], answer: 'hammered out' },
  ],
}
const PER_LEVEL = 5
const PASS = 3

const shuffle = <T,>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

type Stage = 'intro' | 'test' | 'result'

/** `welcome`: shown right after sign-up — greets the new learner and can be skipped. */
/** Opens the Tasks section on the exercises of one grammar topic (level = the topic's level). */
type Practice = (level: string, grammarId: string) => void

export function PlacementTest({ go, welcome = false, practice, openLesson }: { go: (v: string) => void; welcome?: boolean; practice?: Practice; openLesson?: (id: string) => void }) {
  const { t } = useTranslation()
  const { userId, profile, settings, updateSettings } = useAuth()
  const [stage, setStage] = useState<Stage>('intro')
  const [round, setRound] = useState(0) // a new shuffle for every attempt
  const [levelIdx, setLevelIdx] = useState(0)
  const [qIdx, setQIdx] = useState(0)
  const [scores, setScores] = useState<number[]>([]) // correct answers per level reached
  const [saved, setSaved] = useState(false)
  const [given, setGiven] = useState<string[][]>([]) // the learner's answer to every question, per level ('' = don't know)

  const deck = useMemo(
    () => CEFR_LEVELS.map((l) => QUESTIONS[l].map((q) => ({ ...q, options: shuffle(q.options) }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [round],
  )

  const asked = scores.reduce((n, _, i) => n + (i < levelIdx ? PER_LEVEL : 0), 0) + qIdx
  const maxQuestions = CEFR_LEVELS.length * PER_LEVEL
  const passedCount = scores.filter((s, i) => s >= PASS && scores.slice(0, i).every((p) => p >= PASS)).length
  const result: CefrLevel = CEFR_LEVELS[Math.max(0, passedCount - 1)]

  function start() {
    setRound((r) => r + 1)
    setLevelIdx(0)
    setQIdx(0)
    setScores([0])
    setGiven([[]])
    setSaved(false)
    setStage('test')
  }

  function answer(option: string) {
    const right = option === deck[levelIdx][qIdx].answer
    const nextGiven = given.map((x) => [...x])
    ;(nextGiven[levelIdx] ??= [])[qIdx] = option
    setGiven(nextGiven)
    const nextScores = [...scores]
    nextScores[levelIdx] = (nextScores[levelIdx] ?? 0) + (right ? 1 : 0)
    if (qIdx + 1 < PER_LEVEL) {
      setScores(nextScores)
      setQIdx(qIdx + 1)
      return
    }
    // level finished: go on only if it was passed and there is a next level
    if (nextScores[levelIdx] >= PASS && levelIdx + 1 < CEFR_LEVELS.length) {
      setScores([...nextScores, 0])
      setLevelIdx(levelIdx + 1)
      setQIdx(0)
    } else {
      setScores(nextScores)
      finish(nextScores, nextGiven)
    }
  }

  function finish(final: number[], answers: string[][]) {
    let passed = 0
    while (passed < final.length && final[passed] >= PASS) passed++
    const level = CEFR_LEVELS[Math.max(0, passed - 1)]
    const record: api.PlacementResult = {
      level,
      scores: final,
      misses: missesOf(answers, deck).map((m) => ({ l: m.level, t: m.q.topic ?? null, q: m.q.q, g: m.given ?? '', a: m.q.answer })),
      takenAt: new Date().toISOString(),
    }
    if (userId) {
      api.recordPlacement(welcome ? 'welcome' : 'test', record).catch(() => {})
      // right after sign-up the level is set straight away, so the first lessons already fit
      if (welcome && level !== settings.english_level) {
        updateSettings({ english_level: level }).then(() => setSaved(true)).catch(() => {})
      }
    } else {
      try {
        localStorage.setItem(PLACEMENT_KEY, level)
        localStorage.setItem(PLACEMENT_RESULT_KEY, JSON.stringify(record))
      } catch {
        /* no storage: the guest just sees the result */
      }
    }
    setStage('result')
  }

  async function save() {
    await updateSettings({ english_level: result })
    setSaved(true)
  }

  if (stage === 'intro') {
    return (
      <section className="mx-auto max-w-2xl px-6 pt-6 pb-24">
        <LeanSays pose="neutral" size={110}>
          <span className="font-display text-2xl font-semibold">
            {welcome ? t('placement.welcomeTitle', { name: profile?.full_name ?? '' }) : t('placement.title')}
          </span>
          <br />
          <span className="text-mute">{welcome ? t('placement.welcomeIntro') : t('placement.intro')}</span>
        </LeanSays>
        <ul className="mt-6 space-y-2 rounded-2xl border border-line bg-paper p-5 text-ink/80">
          <li>⏱ {t('placement.time')}</li>
          <li>📈 {t('placement.adaptive')}</li>
          <li>🤫 {t('placement.noHelp')}</li>
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button onClick={start} className="px-8 py-3 text-lg">
            {t('placement.start')}
          </Button>
          {welcome && (
            <Button variant="ghost" onClick={() => go('home')}>
              {t('placement.skip')}
            </Button>
          )}
        </div>
      </section>
    )
  }

  if (stage === 'test') {
    const q = deck[levelIdx][qIdx]
    const [before, after] = q.q.split('___')
    return (
      <section className="mx-auto max-w-2xl px-6 pt-6 pb-24">
        <div className="mb-2 flex items-center justify-between text-sm text-mute">
          <span>{t('placement.question', { n: asked + 1 })}</span>
          <button onClick={() => setStage('intro')} className="hover:text-ink">
            {t('placement.quit')}
          </button>
        </div>
        <div className="mb-6 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-plum transition-all" style={{ width: `${(100 * (asked + 1)) / maxQuestions}%` }} />
        </div>
        <p className="mb-6 rounded-3xl border border-line bg-paper p-6 font-display text-2xl leading-snug font-semibold sm:text-3xl">
          {before}
          <span className="mx-1 inline-block min-w-16 border-b-2 border-plum align-baseline" />
          {after}
        </p>
        <div className="grid gap-3">
          {q.options.map((o) => (
            <button
              key={`${round}-${levelIdx}-${qIdx}-${o}`}
              onClick={() => answer(o)}
              className="rounded-2xl border border-line bg-paper px-5 py-4 text-left font-body text-lg font-semibold transition hover:border-plum hover:bg-lilac/50"
            >
              {o}
            </button>
          ))}
          <button onClick={() => answer('')} className="mt-1 text-sm font-semibold text-mute hover:text-ink">
            {t('placement.dontKnow')}
          </button>
        </div>
      </section>
    )
  }

  const current = settings.english_level
  return (
    <section className="mx-auto max-w-2xl px-6 pt-6 pb-24">
      <LeanSays pose="happy" size={110}>
        <span className="text-mute">{t('placement.yourLevel')}</span>
        <br />
        <span className="font-display text-5xl font-semibold text-plum">{result}</span>
        <span className="ml-2 font-display text-xl font-semibold">{t(`placement.names.${result}`)}</span>
      </LeanSays>
      <p className="mt-5 text-ink/80">{t(`placement.about.${result}`)}</p>

      {userId && openLesson && (
        <div className="mt-6">
          <FirstStep level={result} given={given} deck={deck} open={openLesson} />
        </div>
      )}

      <div className="mt-5 grid grid-cols-6 gap-1.5">
        {CEFR_LEVELS.map((l, i) => {
          const s = scores[i]
          const ok = s !== undefined && s >= PASS
          return (
            <div key={l} className="text-center">
              <div className={`h-2 rounded-full ${s === undefined ? 'bg-line' : ok ? 'bg-plum' : 'bg-warn/60'}`} />
              <p className={`mt-1 text-xs font-semibold ${l === result ? 'text-plum' : 'text-mute'}`}>{l}</p>
              <p className="text-[11px] text-mute">{s === undefined ? '—' : `${s}/${PER_LEVEL}`}</p>
            </div>
          )
        })}
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        {userId ? (
          saved || current === result ? (
            <span className="rounded-full bg-lilac px-4 py-2 text-sm font-semibold text-plum-deep">✓ {t('placement.saved', { level: result })}</span>
          ) : (
            <Button onClick={save}>{t('placement.save', { level: result })}</Button>
          )
        ) : (
          <Button onClick={() => go('signup')}>{t('placement.signUp')}</Button>
        )}
        <Button variant="soft" onClick={() => go('study')}>
          {t('placement.toLessons')}
        </Button>
        <ShareResult level={result} scores={scores} pass={PASS} />
        <Button variant="ghost" onClick={start}>
          {t('placement.again')}
        </Button>
      </div>
      {userId && !saved && current !== result && <p className="mt-2 text-sm text-mute">{t('placement.currentLevel', { level: current })}</p>}
      {!userId && <p className="mt-2 text-sm text-mute">{t('placement.guestHint')}</p>}

      <Gaps given={given} deck={deck} go={go} practice={practice} />
      <TestReview given={given} deck={deck} />
    </section>
  )
}

/* ---------------- the first lesson ---------------- */

/** One concrete task set to start with right after the test: on a grammar topic the learner
 *  got wrong (at their level or the next one), otherwise the first unfinished one of their level. */
function FirstStep({ level, given, deck, open }: { level: CefrLevel; given: string[][]; deck: Q[][]; open: (id: string) => void }) {
  const topics = useMemo(() => missesOf(given, deck).map((m) => m.q.topic).filter((x): x is string => !!x), [given, deck])
  return <NextStep level={level} topics={topics} open={open} title="first" />
}

/* ---------------- what to work on ---------------- */

type Miss = { level: CefrLevel; q: Q; given: string }

/**
 * Mistakes split in two: gaps (wrong answers on levels the learner passed — things to brush up)
 * and the next step (wrong answers on the first level not passed — what to learn next).
 * Grammar mistakes link to their topic; vocabulary ones show the right word.
 */
/** Every wrong answer (or "don't know") with its level, in test order. */
function missesOf(given: string[][], deck: Q[][]): (Miss & { li: number })[] {
  const out: (Miss & { li: number })[] = []
  given.forEach((answers, li) =>
    answers.forEach((a, qi) => {
      const q = deck[li]?.[qi]
      if (q && a !== q.answer) out.push({ level: CEFR_LEVELS[li], q, given: a, li })
    }),
  )
  return out
}

function Gaps({ given, deck, go, practice }: { given: string[][]; deck: Q[][]; go: (v: string) => void; practice?: Practice }) {
  const { t, i18n } = useTranslation()
  const [topics, setTopics] = useState<api.GrammarTopic[]>([])
  useEffect(() => {
    api.grammarTopics().then(setTopics).catch(() => {})
  }, [])

  // levels passed in a row from A1; the level right after them is where the test stopped
  let passed = 0
  while (passed < given.length && given[passed].filter((a, i) => a === deck[passed][i].answer).length >= PASS) passed++
  const misses = missesOf(given, deck)
  const gaps = misses.filter((m) => m.li < passed)
  const next = misses.filter((m) => m.li === passed)

  if (misses.length === 0) return <p className="mt-6 rounded-2xl bg-lilac/60 px-4 py-3 text-sm font-semibold text-plum-deep">✨ {t('placement.noMistakes')}</p>

  return (
    <div className="mt-8 space-y-6">
      {gaps.length > 0 && <MissList title={t('placement.gapsTitle')} hint={t('placement.gapsHint')} items={gaps} topics={topics} lang={i18n.language} go={go} practice={practice} />}
      {next.length > 0 && <MissList title={t('placement.nextTitle')} hint={t('placement.nextHint')} items={next} topics={topics} lang={i18n.language} go={go} practice={practice} />}
    </div>
  )
}

/** The whole test, question by question: every option, the right one in green, a wrong choice in red. */
function TestReview({ given, deck }: { given: string[][]; deck: Q[][] }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const asked = given.filter((a) => a.length > 0)
  if (asked.length === 0) return null
  const total = asked.reduce((n, a) => n + a.length, 0)
  const right = asked.reduce((n, a, li) => n + a.filter((x, qi) => x === deck[li][qi].answer).length, 0)

  return (
    <div className="mt-8">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-left font-semibold transition hover:border-plum/40"
        aria-expanded={open}
      >
        <span>
          🔍 {t('placement.reviewTest')} <span className="font-normal text-mute">· {t('placement.reviewScore', { right, total })}</span>
        </span>
        <span className={`text-plum transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && (
        <div className="mt-3 space-y-5">
          <p className="text-sm text-mute">{t('placement.reviewHint')}</p>
          {asked.map((answers, li) => (
            <div key={li}>
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Badge>{CEFR_LEVELS[li]}</Badge>
                <span className="text-mute">{answers.filter((x, qi) => x === deck[li][qi].answer).length}/{answers.length}</span>
              </p>
              <ol className="space-y-2">
                {answers.map((a, qi) => {
                  const q = deck[li][qi]
                  const ok = a === q.answer
                  const [before, after] = q.q.split('___')
                  return (
                    <li key={qi} className={`rounded-2xl border bg-paper p-3 ${ok ? 'border-good/40' : 'border-warn/40'}`}>
                      <p className="font-body">
                        <span className={`mr-1.5 font-bold ${ok ? 'text-good' : 'text-warn'}`}>{ok ? '✓' : '✗'}</span>
                        {before}
                        <b className="text-plum">{q.answer}</b>
                        {after}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-sm">
                        {q.options.map((o) => (
                          <span
                            key={o}
                            className={`rounded-full border px-2.5 py-0.5 ${
                              o === q.answer
                                ? 'border-good/50 bg-good/10 font-semibold text-good'
                                : o === a
                                  ? 'border-warn/50 bg-warn/10 text-warn line-through'
                                  : 'border-line text-mute'
                            }`}
                          >
                            {o}
                          </span>
                        ))}
                        {a === '' && <span className="rounded-full border border-warn/50 bg-warn/10 px-2.5 py-0.5 text-warn">{t('placement.dontKnow')}</span>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MissList({ title, hint, items, topics, lang, go, practice }: { title: string; hint: string; items: Miss[]; topics: api.GrammarTopic[]; lang: string; go: (v: string) => void; practice?: Practice }) {
  const { t } = useTranslation()
  // one row per grammar topic (several mistakes on the same topic are shown together); vocabulary rows stay separate
  const rows: { key: string; level: CefrLevel; topic: api.GrammarTopic | null; misses: Miss[] }[] = []
  for (const m of items) {
    const topic = m.q.topic ? (topics.find((g) => g.code === m.q.topic) ?? null) : null
    const key = m.q.topic ?? `vocab:${m.q.q}`
    const row = rows.find((r) => r.key === key)
    if (row) row.misses.push(m)
    else rows.push({ key, level: m.level, topic, misses: [m] })
  }
  return (
    <div>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <p className="mb-3 text-sm text-mute">{hint}</p>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.key} className="rounded-2xl border border-line bg-paper p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge>{r.level}</Badge>
              <span className="font-semibold">{r.topic ? api.grammarTitle(r.topic, lang) : (r.misses[0].q.topic ?? t('placement.vocabulary'))}</span>
            </div>
            {r.misses.map((m) => {
              const [before, after] = m.q.q.split('___')
              return (
                <p key={m.q.q} className="font-body text-ink/90">
                  {before}
                  <b className="text-plum">{m.q.answer}</b>
                  {after}
                  {m.given && <span className="ml-2 text-sm text-mute">({t('placement.youAnswered')} <s>{m.given}</s>)</span>}
                </p>
              )
            })}
            {r.topic ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="soft"
                  onClick={() => {
                    openGrammarTopic(r.topic!.id)
                    go('study')
                  }}
                >
                  📖 {t('placement.review')}
                </Button>
                {practice && (
                  <Button variant="ghost" onClick={() => practice(r.topic!.cefr ?? r.level, r.topic!.id)}>
                    ✏️ {t('placement.practiceTopic')}
                  </Button>
                )}
              </div>
            ) : (
              !r.misses[0].q.topic && (
                <Button variant="ghost" className="mt-2" onClick={() => go('practice')}>
                  {t('placement.practiceWords')}
                </Button>
              )
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
