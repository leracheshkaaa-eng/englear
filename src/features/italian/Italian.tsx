/* Hidden Italian section (admins only): the A1 course, a conjugation trainer and flashcards.
   Interface text is Russian on purpose — this page is a private study tool. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../lib/auth'
import { setItalianSpeech, speak } from '../../lib/supabase'
import { Badge, Button, SpeakerButton, inputCls } from '../../lib/ui'
import { ExerciseView } from '../lessons'
import { shuffled } from '../../lib/exercises'
import { ALL_LESSONS, UNITS, lessonById, type Block, type ItLesson, type Word } from './course'
import { GROUPS, PERSONS, TENSES, VERBS, answers, checkForm, futuro, passatoForms, presente, ruleFor, splitEnding, type Check, type Group, type Tense, type Verb } from './verbs'
import { Homework } from './Homework'
import { isDue, loadItalian, nextBox, update, useItalian } from './store'

type Tab = 'course' | 'homework' | 'verbs' | 'cards'
const NO_HINTS = new Map()

export function Italian() {
  const { userId } = useAuth()
  const [tab, setTab] = useState<Tab>('course')
  const [lessonId, setLessonId] = useState<string | null>(null)

  useEffect(() => {
    setItalianSpeech(true)
    return () => setItalianSpeech(false)
  }, [])
  useEffect(() => {
    if (userId) loadItalian(userId).catch(() => {})
  }, [userId])

  const lesson = lessonId ? lessonById(lessonId) : null

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">
          <span className="mr-2">🇮🇹</span>Italiano <span className="text-plum">A1</span>
        </h1>
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-paper p-1">
          {([
            ['course', '📚 Курс'],
            ['homework', '📝 Домашка'],
            ['verbs', '🔁 Спряжения'],
            ['cards', '🃏 Карточки'],
          ] as [Tab, string][]).map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id)
                setLessonId(null)
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-body text-sm font-semibold transition-colors sm:px-4 ${tab === id ? 'bg-plum text-paper' : 'text-mute hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {tab === 'course' && (lesson ? <LessonView lesson={lesson} onBack={() => setLessonId(null)} onNext={setLessonId} /> : <Course open={setLessonId} />)}
        {tab === 'homework' && <Homework />}
        {tab === 'verbs' && <Verbs />}
        {tab === 'cards' && <Cards />}
      </div>
    </div>
  )
}

/* ============================== course ============================== */

function Course({ open }: { open: (id: string) => void }) {
  const st = useItalian()
  return (
    <div className="space-y-5">
      {UNITS.map((u) => {
        const done = u.lessons.filter((l) => st.done[l.id]).length
        return (
          <section key={u.id} className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-body text-xs font-semibold uppercase tracking-wide text-mute">{u.n === '0' ? 'Unità introduttiva' : `Unità ${u.n}`}</p>
                <h2 className="font-display text-2xl font-semibold">
                  {u.title} <span className="text-base font-normal text-mute">· {u.ru}</span>
                </h2>
                <p className="mt-1 text-sm text-mute">{u.topics}</p>
              </div>
              {u.lessons.length > 0 ? (
                <Badge>
                  {done}/{u.lessons.length}
                </Badge>
              ) : (
                <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-mute">скоро</span>
              )}
            </div>
            {u.lessons.length > 0 && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {u.lessons.map((l, i) => {
                  const d = st.done[l.id]
                  return (
                    <button
                      key={l.id}
                      onClick={() => open(l.id)}
                      className="flex items-center gap-3 rounded-2xl border border-line bg-sand/40 p-3 text-left transition-colors hover:border-lavender hover:bg-lilac/50"
                    >
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-display font-semibold ${d ? 'bg-good/15 text-good' : 'bg-lilac text-plum-deep'}`}>
                        {d ? '✓' : l.id.endsWith('test') ? '★' : i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-body font-semibold">{l.title}</span>
                        <span className="block truncate text-sm text-mute">{l.ru}</span>
                      </span>
                      {d && <span className="ml-auto shrink-0 text-sm font-semibold text-good">{d.score}/{d.total}</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

/** **bold** inside theory strings */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith('**') ? (
          <b key={i} className="font-semibold text-plum-deep">
            {part.slice(2, -2)}
          </b>
        ) : (
          part
        ),
      )}
    </>
  )
}

function Theory({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-3 font-body leading-relaxed">
      {blocks.map((b, i) => {
        if ('h' in b) return <h3 key={i} className="pt-2 font-display text-xl font-semibold">{b.h}</h3>
        if ('p' in b) return <p key={i}><Rich text={b.p} /></p>
        if ('tip' in b)
          return (
            <p key={i} className="rounded-2xl border border-lavender/60 bg-lilac/50 px-4 py-3 text-sm">
              💡 <Rich text={b.tip} />
            </p>
          )
        if ('table' in b)
          return (
            <div key={i} className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-separate border-spacing-0 overflow-hidden rounded-2xl border border-line text-sm">
                <tbody>
                  {b.table.map((row, r) => (
                    <tr key={r} className={r === 0 && b.head !== false ? 'bg-lilac/60 font-semibold' : r % 2 ? 'bg-paper' : 'bg-sand/40'}>
                      {row.map((c, k) => (
                        <td key={k} className={`border-b border-line px-3 py-2 ${k === 0 && (r > 0 || b.head === false) ? 'font-semibold text-plum-deep' : ''}`}>
                          <Rich text={c} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        return (
          <ul key={i} className="space-y-1.5">
            {b.ex.map(([it, ru], k) => (
              <li key={k} className="flex flex-wrap items-center gap-2">
                <SpeakerButton text={it.split('→')[0].trim()} className="h-7 w-7" />
                <span className="font-semibold">{it}</span>
                {ru && <span className="text-mute">— {ru}</span>}
              </li>
            ))}
          </ul>
        )
      })}
    </div>
  )
}

function LessonView({ lesson, onBack, onNext }: { lesson: ItLesson; onBack: () => void; onNext: (id: string) => void }) {
  const st = useItalian()
  const [results, setResults] = useState<Record<number, boolean>>({})
  const [finished, setFinished] = useState(false)
  const [round, setRound] = useState(0) // remounts the exercises for a fresh try
  const total = lesson.exercises.length
  const checked = Object.keys(results).length
  const score = Object.values(results).filter(Boolean).length
  const idx = ALL_LESSONS.findIndex((l) => l.id === lesson.id)
  const next = ALL_LESSONS[idx + 1]
  const best = st.done[lesson.id]

  useEffect(() => {
    setResults({})
    setFinished(false)
    window.scrollTo(0, 0)
  }, [lesson.id])

  function finish() {
    setFinished(true)
    if (!best || score >= best.score) update((s) => ({ ...s, done: { ...s.done, [lesson.id]: { score, total, at: new Date().toISOString() } } }))
  }

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="font-body text-sm font-semibold text-mute hover:text-plum">
        ← Все уроки
      </button>
      <header>
        <h2 className="font-display text-3xl font-semibold">{lesson.title}</h2>
        <p className="mt-1 text-mute">{lesson.ru}</p>
        {lesson.book && <p className="mt-2 text-sm text-mute">📖 По книге: {lesson.book}</p>}
      </header>

      <section className="rounded-3xl border border-line bg-paper p-5 sm:p-7">
        <Theory blocks={lesson.theory} />
      </section>

      {lesson.words.length > 0 && <WordList words={lesson.words} />}

      <h3 className="font-display text-2xl font-semibold">Задания</h3>
      <div className="space-y-5">
        {lesson.exercises.map((ex, i) => (
          <ExerciseView
            key={`${lesson.id}-${round}-${i}`}
            ex={ex}
            dict={NO_HINTS}
            translations={false}
            onCheck={(_r, ev) => setResults((m) => (i in m ? m : { ...m, [i]: ev.correct }))}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-paper p-4">
        {finished ? (
          <>
            <p className="font-display text-xl font-semibold">
              {score === total ? '🎉' : score >= total * 0.7 ? '👏' : '💪'} {score} из {total} с первого раза
            </p>
            <div className="flex gap-2">
              <Button
                variant="soft"
                onClick={() => {
                  setResults({})
                  setFinished(false)
                  setRound((r) => r + 1)
                  window.scrollTo(0, 0)
                }}
              >
                Ещё раз
              </Button>
              {next && <Button onClick={() => onNext(next.id)}>Дальше: {next.title} →</Button>}
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-mute">
              Проверено {checked} из {total}
              {best && <> · лучший результат {best.score}/{best.total}</>}
            </p>
            <Button onClick={finish} disabled={checked < total}>
              Завершить урок
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

function WordList({ words }: { words: Word[] }) {
  return (
    <section className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
      <h3 className="font-display text-xl font-semibold">Слова урока</h3>
      <p className="mt-1 text-sm text-mute">Они уже есть во вкладке «Карточки» — набор этого урока.</p>
      <div className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {words.map(([it, ru]) => (
          <div key={it} className="flex items-center gap-2 border-b border-line/60 pb-1.5">
            <SpeakerButton text={it} className="h-7 w-7 shrink-0" />
            <span className="font-semibold">{it}</span>
            <span className="ml-auto text-right text-sm text-mute">{ru}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ============================== conjugations ============================== */

const ACCENT_KEYS = ['à', 'è', 'é', 'ì', 'ò', 'ù']

function AccentKeys({ onKey }: { onKey: (c: string) => void }) {
  return (
    <div className="flex gap-1.5">
      {ACCENT_KEYS.map((c) => (
        <button
          key={c}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKey(c)}
          className="h-9 w-9 rounded-xl border border-line bg-sand/60 font-body text-lg font-semibold hover:border-lavender hover:bg-lilac"
        >
          {c}
        </button>
      ))}
    </div>
  )
}

function insertAt(input: HTMLInputElement | null, value: string, c: string, set: (v: string) => void) {
  if (!input) return set(value + c)
  const a = input.selectionStart ?? value.length
  const b = input.selectionEnd ?? value.length
  set(value.slice(0, a) + c + value.slice(b))
  requestAnimationFrame(() => {
    input.focus()
    input.setSelectionRange(a + 1, a + 1)
  })
}

type Mode = 'drill' | 'table' | 'cheat'

function Verbs() {
  const [tense, setTense] = useState<Tense>('presente')
  const [groups, setGroups] = useState<Group[]>(['essere-avere', 'are', 'ere', 'ire'])
  const [mode, setMode] = useState<Mode>('drill')
  const pool = useMemo(() => VERBS.filter((v) => groups.includes(v.group)), [groups])

  return (
    <div className="space-y-5">
      <section className="space-y-4 rounded-3xl border border-line bg-paper p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-sm font-semibold text-mute">Время</span>
          {TENSES.map((t) => (
            <Chip key={t.id} on={tense === t.id} onClick={() => setTense(t.id)} title={t.unit}>
              {t.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-sm font-semibold text-mute">Глаголы</span>
          {GROUPS.map((g) => (
            <Chip
              key={g.id}
              on={groups.includes(g.id)}
              title={g.hint}
              onClick={() => setGroups((cur) => (cur.includes(g.id) ? (cur.length > 1 ? cur.filter((x) => x !== g.id) : cur) : [...cur, g.id]))}
            >
              {g.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-20 text-sm font-semibold text-mute">Режим</span>
          <Chip on={mode === 'drill'} onClick={() => setMode('drill')}>⚡ По одной форме</Chip>
          <Chip on={mode === 'table'} onClick={() => setMode('table')}>📋 Вся таблица</Chip>
          <Chip on={mode === 'cheat'} onClick={() => setMode('cheat')}>👀 Шпаргалка</Chip>
        </div>
      </section>

      {mode === 'drill' && <Drill key={tense + groups.join()} tense={tense} pool={pool} />}
      {mode === 'table' && <TableDrill key={tense + groups.join()} tense={tense} pool={pool} />}
      {mode === 'cheat' && <Cheat pool={pool} />}
    </div>
  )
}

function Chip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`rounded-full border px-3 py-1.5 font-body text-sm font-semibold transition-colors ${on ? 'border-plum bg-lilac text-plum-deep' : 'border-line bg-paper text-mute hover:border-lavender hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

const keyOf = (t: Tense, v: Verb, p: number) => `${t}|${v.inf}|${p}`

/** Next form to ask: forms due for review first (lowest box), never the same one twice in a row. */
function pickNext(tense: Tense, pool: Verb[], memory: ReturnType<typeof useItalian>['verbs'], last: string | null) {
  const items = pool.flatMap((v) => PERSONS.map((_, p) => ({ v, p, k: keyOf(tense, v, p) }))).filter((x) => x.k !== last)
  const due = items.filter((x) => isDue(memory[x.k]))
  const from = due.length ? due : items
  const minBox = Math.min(...from.map((x) => memory[x.k]?.box ?? 0))
  const best = from.filter((x) => (memory[x.k]?.box ?? 0) <= minBox + 1)
  return best[Math.floor(Math.random() * best.length)]
}

function Drill({ tense, pool }: { tense: Tense; pool: Verb[] }) {
  const st = useItalian()
  const [q, setQ] = useState(() => pickNext(tense, pool, st.verbs, null))
  const [text, setText] = useState('')
  const [result, setResult] = useState<Check | null>(null)
  const [stats, setStats] = useState({ right: 0, total: 0, streak: 0 })
  const input = useRef<HTMLInputElement>(null)
  const accepted = answers(q.v, tense, q.p)
  const pronoun = PERSONS[q.p]

  useEffect(() => input.current?.focus(), [q])

  function check() {
    if (!text.trim() || result) return
    const r = checkForm(text, accepted)
    setResult(r)
    if (r === 'right') speak(accepted[0])
    setStats((s) => ({ right: s.right + (r === 'right' ? 1 : 0), total: s.total + 1, streak: r === 'right' ? s.streak + 1 : 0 }))
    if (r !== 'accent') update((s) => ({ ...s, verbs: { ...s.verbs, [q.k]: nextBox(s.verbs[q.k], r === 'right') } }))
  }
  function next() {
    setQ(pickNext(tense, pool, st.verbs, q.k))
    setText('')
    setResult(null)
  }

  const [stem, end] = splitEnding(q.v, tense, accepted[0])
  const box = st.verbs[q.k]?.box ?? 0

  return (
    <section className="rounded-3xl border border-line bg-paper p-6 sm:p-8">
      <div className="flex items-center justify-between text-sm text-mute">
        <span>
          {stats.total > 0 && (
            <>
              ✓ {stats.right} из {stats.total}
              {stats.streak >= 3 && <span className="ml-2 font-semibold text-plum">🔥 {stats.streak} подряд</span>}
            </>
          )}
        </span>
        <span title="Насколько хорошо ты знаешь эту форму">{'●'.repeat(Math.min(box, 5)) + '○'.repeat(5 - Math.min(box, 5))}</span>
      </div>

      <p className="mt-6 text-center font-body text-mute">
        {q.v.inf} <span className="text-sm">— {q.v.ru}</span>
      </p>
      <p className="mt-2 text-center font-display text-4xl font-semibold">
        <span className="text-plum">{pronoun}</span> …
      </p>
      <p className="mt-1 text-center text-sm text-mute">{TENSES.find((t) => t.id === tense)!.label}</p>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (result) next()
          else check()
        }}
        className="mx-auto mt-6 flex max-w-md flex-col items-center gap-3"
      >
        <input
          ref={input}
          value={text}
          onChange={(e) => !result && setText(e.target.value)}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          placeholder={tense === 'passato' ? 'например: ho parlato' : 'форма глагола'}
          className={`${inputCls} w-full text-center text-2xl ${result === 'right' ? 'border-good! bg-good/10' : result === 'wrong' ? 'border-warn! bg-warn/10' : result === 'accent' ? 'border-amber-400! bg-amber-50 dark:bg-amber-400/10' : ''}`}
        />
        {!result && <AccentKeys onKey={(c) => insertAt(input.current, text, c, setText)} />}
        <Button type="submit" disabled={!result && !text.trim()} className="min-w-40">
          {result ? 'Дальше →' : 'Проверить'}
        </Button>
      </form>

      {result && (
        <div className={`mx-auto mt-5 max-w-md rounded-2xl p-4 text-center ${result === 'right' ? 'bg-good/10' : result === 'accent' ? 'bg-amber-50 dark:bg-amber-400/10' : 'bg-warn/10'}`}>
          <p className="font-semibold">{result === 'right' ? 'Верно!' : result === 'accent' ? 'Почти! Не забудь ударение:' : 'Правильно так:'}</p>
          <p className="mt-1 flex items-center justify-center gap-2 font-display text-2xl">
            <span>
              {pronoun} {stem}
              <b className="text-plum">{end}</b>
            </span>
            <SpeakerButton text={accepted[0]} />
          </p>
          {accepted.length > 1 && <p className="text-sm text-mute">или: {accepted.slice(1).join(', ')}</p>}
          <p className="mt-2 text-sm text-mute">{ruleFor(q.v, tense)}</p>
        </div>
      )}
    </section>
  )
}

function TableDrill({ tense, pool }: { tense: Tense; pool: Verb[] }) {
  const [verb, setVerb] = useState(() => pool[Math.floor(Math.random() * pool.length)])
  const [vals, setVals] = useState<string[]>(['', '', '', '', '', ''])
  const [checked, setChecked] = useState<Check[] | null>(null)
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const [focus, setFocus] = useState(0)

  function check() {
    const res = PERSONS.map((_, p) => checkForm(vals[p], answers(verb, tense, p)))
    setChecked(res)
    update((s) => {
      const verbs = { ...s.verbs }
      res.forEach((r, p) => {
        if (r !== 'accent') verbs[keyOf(tense, verb, p)] = nextBox(verbs[keyOf(tense, verb, p)], r === 'right')
      })
      return { ...s, verbs }
    })
  }
  function another() {
    const others = pool.filter((v) => v !== verb)
    setVerb(others.length ? others[Math.floor(Math.random() * others.length)] : verb)
    setVals(['', '', '', '', '', ''])
    setChecked(null)
    setTimeout(() => refs.current[0]?.focus(), 0)
  }
  const right = checked?.filter((c) => c === 'right').length ?? 0

  return (
    <section className="rounded-3xl border border-line bg-paper p-6 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-3xl font-semibold">
          {verb.inf} <span className="text-base font-normal text-mute">— {verb.ru}</span>
        </h3>
        <select
          value={verb.inf}
          onChange={(e) => {
            setVerb(VERBS.find((v) => v.inf === e.target.value)!)
            setVals(['', '', '', '', '', ''])
            setChecked(null)
          }}
          className={`${inputCls} py-1 text-sm`}
        >
          {pool.map((v) => (
            <option key={v.inf} value={v.inf}>
              {v.inf}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-1 text-sm text-mute">{TENSES.find((t) => t.id === tense)!.label}</p>

      <div className="mt-5 grid gap-2">
        {PERSONS.map((p, i) => {
          const c = checked?.[i]
          return (
            <div key={p} className="grid grid-cols-[5.5rem_1fr] items-center gap-3">
              <span className="text-right font-display text-lg font-semibold text-plum">{p}</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  value={vals[i]}
                  onFocus={() => setFocus(i)}
                  onChange={(e) => !checked && setVals((v) => v.map((x, k) => (k === i ? e.target.value : x)))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (i < 5) refs.current[i + 1]?.focus()
                      else if (!checked) check()
                    }
                  }}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  className={`${inputCls} w-full max-w-xs text-lg ${c === 'right' ? 'border-good! bg-good/10' : c === 'wrong' ? 'border-warn! bg-warn/10' : c === 'accent' ? 'border-amber-400! bg-amber-50 dark:bg-amber-400/10' : ''}`}
                />
                {c && c !== 'right' && <span className="font-semibold text-good">{answers(verb, tense, i).join(' / ')}</span>}
              </div>
            </div>
          )
        })}
      </div>

      {!checked && (
        <div className="mt-4 sm:pl-[6.25rem]">
          <AccentKeys onKey={(ch) => insertAt(refs.current[focus], vals[focus], ch, (nv) => setVals((v) => v.map((x, k) => (k === focus ? nv : x))))} />
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {checked ? (
          <>
            <p className="font-display text-xl font-semibold">{right === 6 ? '🎉 Всё верно!' : `${right} из 6`}</p>
            <Button onClick={another}>Другой глагол →</Button>
          </>
        ) : (
          <Button onClick={check} disabled={vals.every((v) => !v.trim())}>
            Проверить
          </Button>
        )}
      </div>
      {checked && <p className="mt-3 text-sm text-mute">{ruleFor(verb, tense)}</p>}
    </section>
  )
}

function Cheat({ pool }: { pool: Verb[] }) {
  const [inf, setInf] = useState(pool[0]?.inf ?? 'essere')
  const v = VERBS.find((x) => x.inf === inf) ?? VERBS[0]
  const cols: [string, string[]][] = [
    ['Presente', presente(v)],
    ['Passato prossimo', PERSONS.map((_, p) => passatoForms(v, p).join(' / '))],
    ['Futuro', futuro(v)],
  ]
  return (
    <section className="rounded-3xl border border-line bg-paper p-6 sm:p-8">
      <div className="flex flex-wrap gap-1.5">
        {pool.map((x) => (
          <Chip key={x.inf} on={x.inf === inf} onClick={() => setInf(x.inf)}>
            {x.inf}
          </Chip>
        ))}
      </div>
      <h3 className="mt-6 font-display text-3xl font-semibold">
        {v.inf} <span className="text-base font-normal text-mute">— {v.ru}</span>
      </h3>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left">
          <thead>
            <tr className="text-sm text-mute">
              <th className="pb-2" />
              {cols.map(([h]) => (
                <th key={h} className="pb-2 pr-4 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERSONS.map((p, i) => (
              <tr key={p} className="border-t border-line">
                <td className="py-2 pr-4 font-display font-semibold text-plum">{p}</td>
                {cols.map(([h, forms]) => (
                  <td key={h} className="py-2 pr-4">
                    <button onClick={() => speak(forms[i].split(' / ')[0])} className="text-left hover:text-plum">
                      {forms[i]}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-mute">
        Нажми на форму, чтобы услышать её. Passato prossimo: {ruleFor(v, 'passato')}. Futuro: {ruleFor(v, 'futuro')}.
      </p>
    </section>
  )
}

/* ============================== flashcards ============================== */

type Card = { it: string; ru: string; own?: string }

function Cards() {
  const st = useItalian()
  const decks = useMemo(
    () => [
      ...ALL_LESSONS.filter((l) => l.words.length).map((l) => ({ id: l.id, title: l.title, cards: l.words.map(([it, ru]) => ({ it, ru })) as Card[] })),
      { id: 'own', title: 'Мои карточки', cards: st.cards.map((c) => ({ it: c.it, ru: c.ru, own: c.id })) as Card[] },
    ],
    [st.cards],
  )
  const [deckIds, setDeckIds] = useState<string[]>([])
  const [studying, setStudying] = useState<{ cards: Card[]; reverse: boolean } | null>(null)
  const [reverse, setReverse] = useState(false)

  const picked = decks.filter((d) => deckIds.includes(d.id))
  const pickedCards = picked.flatMap((d) => d.cards)
  const dueCards = pickedCards.filter((c) => isDue(st.words[c.it]))

  if (studying) return <Study cards={studying.cards} reverse={studying.reverse} onDone={() => setStudying(null)} />

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
        <h3 className="font-display text-xl font-semibold">Наборы</h3>
        <p className="mt-1 text-sm text-mute">Выбери один или несколько. Сначала показываются слова, которые пора повторить.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {decks.map((d) => {
            const due = d.cards.filter((c) => isDue(st.words[c.it])).length
            const learned = d.cards.filter((c) => (st.words[c.it]?.box ?? 0) >= 3).length
            const on = deckIds.includes(d.id)
            return (
              <button
                key={d.id}
                onClick={() => setDeckIds((cur) => (on ? cur.filter((x) => x !== d.id) : [...cur, d.id]))}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${on ? 'border-plum bg-lilac/70' : 'border-line bg-sand/40 hover:border-lavender'}`}
              >
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border text-sm ${on ? 'border-plum bg-plum text-paper' : 'border-line bg-paper'}`}>{on ? '✓' : ''}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{d.title}</span>
                  <span className="block text-sm text-mute">
                    {d.cards.length} слов · выучено {learned}
                    {due > 0 && d.cards.length > 0 && <> · повторить {due}</>}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button disabled={!pickedCards.length} onClick={() => setStudying({ cards: shuffled(dueCards.length ? dueCards : pickedCards), reverse })}>
            {dueCards.length ? `Учить ${dueCards.length}` : pickedCards.length ? `Повторить все ${pickedCards.length}` : 'Выбери набор'}
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-mute">
            <input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} className="accent-plum" />
            Сначала русский (переводить на итальянский)
          </label>
        </div>
      </section>

      <OwnCards />
    </div>
  )
}

function OwnCards() {
  const st = useItalian()
  const [it, setIt] = useState('')
  const [ru, setRu] = useState('')
  const itRef = useRef<HTMLInputElement>(null)

  function add() {
    if (!it.trim() || !ru.trim()) return
    update((s) => ({ ...s, cards: [{ id: crypto.randomUUID(), it: it.trim(), ru: ru.trim() }, ...s.cards] }))
    setIt('')
    setRu('')
    itRef.current?.focus()
  }

  return (
    <section className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
      <h3 className="font-display text-xl font-semibold">Мои карточки</h3>
      <p className="mt-1 text-sm text-mute">Добавляй слова и фразы с занятий — они попадут в набор «Мои карточки».</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
        className="mt-4 flex flex-wrap gap-2"
      >
        <input ref={itRef} value={it} onChange={(e) => setIt(e.target.value)} placeholder="по-итальянски: la stazione" autoCapitalize="off" className={`${inputCls} min-w-0 flex-1`} />
        <input value={ru} onChange={(e) => setRu(e.target.value)} placeholder="перевод: вокзал" className={`${inputCls} min-w-0 flex-1`} />
        <Button type="submit" disabled={!it.trim() || !ru.trim()}>
          Добавить
        </Button>
      </form>
      {st.cards.length > 0 && (
        <ul className="mt-4 divide-y divide-line/70">
          {st.cards.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-2">
              <SpeakerButton text={c.it} className="h-7 w-7 shrink-0" />
              <span className="font-semibold">{c.it}</span>
              <span className="text-mute">— {c.ru}</span>
              <button
                onClick={() => update((s) => ({ ...s, cards: s.cards.filter((x) => x.id !== c.id) }))}
                aria-label={`Удалить ${c.it}`}
                className="ml-auto rounded-full px-2 text-mute hover:text-warn"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Study({ cards, reverse, onDone }: { cards: Card[]; reverse: boolean; onDone: () => void }) {
  const [queue, setQueue] = useState(cards)
  const [flipped, setFlipped] = useState(false)
  const [score, setScore] = useState({ know: 0, again: 0 })
  const card = queue[0]

  useEffect(() => {
    if (card && !reverse) speak(card.it)
  }, [card, reverse])

  function answer(know: boolean) {
    update((s) => ({ ...s, words: { ...s.words, [card.it]: nextBox(s.words[card.it], know) } }))
    setScore((x) => (know ? { ...x, know: x.know + 1 } : { ...x, again: x.again + 1 }))
    // a forgotten card comes back a few cards later in this session
    setQueue((q) => {
      const rest = q.slice(1)
      if (know) return rest
      const at = Math.min(3, rest.length)
      return [...rest.slice(0, at), card, ...rest.slice(at)]
    })
    setFlipped(false)
  }

  if (!card)
    return (
      <section className="rounded-3xl border border-line bg-paper p-8 text-center">
        <p className="text-5xl">🎉</p>
        <p className="mt-3 font-display text-2xl font-semibold">Готово!</p>
        <p className="mt-1 text-mute">
          Помню: {score.know} · повторила ещё раз: {score.again}
        </p>
        <Button onClick={onDone} className="mt-5">
          К наборам
        </Button>
      </section>
    )

  const front = reverse ? card.ru : card.it
  const back = reverse ? card.it : card.ru

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between text-sm text-mute">
        <button onClick={onDone} className="font-semibold hover:text-plum">
          ← Наборы
        </button>
        <span>Осталось {queue.length}</span>
      </div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          setFlipped(true)
          if (reverse) speak(card.it)
        }}
        onKeyDown={(e) => e.key === ' ' && setFlipped(true)}
        className="grid min-h-64 cursor-pointer place-items-center rounded-3xl border border-line bg-paper p-8 text-center shadow-[0_10px_30px_-18px_rgba(60,42,112,0.5)]"
      >
        <div>
          <p className="flex items-center justify-center gap-3 font-display text-4xl font-semibold">
            {front}
            {!reverse && <SpeakerButton text={card.it} />}
          </p>
          {flipped ? (
            <p className="mt-5 flex items-center justify-center gap-2 border-t border-line pt-5 text-2xl text-plum-deep">
              {back}
              {reverse && <SpeakerButton text={card.it} />}
            </p>
          ) : (
            <p className="mt-5 text-sm text-mute">нажми, чтобы увидеть перевод</p>
          )}
        </div>
      </div>
      {flipped && (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="danger" onClick={() => answer(false)}>
            Не помню
          </Button>
          <Button onClick={() => answer(true)}>Помню ✓</Button>
        </div>
      )}
    </section>
  )
}
