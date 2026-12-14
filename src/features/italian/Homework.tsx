/* Homework from the textbooks: pick the book and the page, and the page's exercises come back as
   fields to type into. The page comes from the learner's own PDF (kept in this browser only), a
   photo, or pasted text. Answers are kept per page (store.hw), so the page opens again from the list. */
import { Fragment, useEffect, useRef, useState } from 'react'
import { Button, inputCls } from '../../lib/ui'
import { scanHomework } from '../../lib/api'
import { hwKey, update, useItalian, type HwExercise, type HwPage } from './store'
import type { BookSlot, RenderedPage } from './pdfBooks'

const BOOKS: { slot: BookSlot; name: string; label: string }[] = [
  { slot: 'libro', name: 'Nuovissimo Progetto italiano 1 — Libro dello studente', label: 'Libro (учебник)' },
  { slot: 'quaderno', name: 'Nuovissimo Progetto italiano 1 — Quaderno degli esercizi', label: 'Quaderno (рабочая тетрадь)' },
  { slot: 'grammatica', name: 'Una grammatica italiana per tutti 1', label: 'Grammatica per tutti' },
]
const short = (book: string) => BOOKS.find((b) => b.name === book)?.label ?? book
const GAP = /_{3,}/
const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù', '’']
// pdf.js is large: loaded only when a book is opened
const pdf = () => import('./pdfBooks')

export function Homework() {
  const [open, setOpen] = useState<string | null>(null)
  const st = useItalian()
  const page = open ? st.hw[open] : null
  return page ? <PageView page={page} onBack={() => setOpen(null)} /> : <Picker onOpen={setOpen} />
}

/* ============================== choose a page ============================== */

type Mode = 'pdf' | 'photo' | 'paste'

function Picker({ onOpen }: { onOpen: (key: string) => void }) {
  const st = useItalian()
  const [bookIdx, setBookIdx] = useState<number>(0) // -1: another book
  const [other, setOther] = useState('')
  const [page, setPage] = useState('')
  const [mode, setMode] = useState<Mode>('pdf')
  const [photos, setPhotos] = useState<string[]>([])
  const [pasted, setPasted] = useState('')
  const [rendered, setRendered] = useState<{ page: RenderedPage; idx: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const book = bookIdx >= 0 ? BOOKS[bookIdx] : null
  const bookName = book ? book.name : other.trim()
  const pageNo = page.trim()
  const key = hwKey(bookName, pageNo)
  const existing = bookName && pageNo ? st.hw[key] : undefined
  const usePdf = mode === 'pdf' && !!book
  const ready = usePdf ? !!rendered : mode === 'photo' ? photos.length > 0 : pasted.trim().length >= 10

  async function addPhotos(files: FileList | null) {
    if (!files) return
    setError('')
    const next = [...photos]
    for (const f of Array.from(files).slice(0, 2 - photos.length)) {
      try {
        next.push(await shrink(f))
      } catch {
        setError('Не получилось открыть фото. Попробуй другое.')
      }
    }
    setPhotos(next)
  }

  async function scan() {
    setBusy(true)
    setError('')
    try {
      const res = usePdf
        ? await scanHomework(bookName, pageNo, [rendered!.page.jpeg], rendered!.page.text, 'pdf')
        : mode === 'photo'
          ? await scanHomework(bookName, pageNo, photos, '', 'photo')
          : await scanHomework(bookName, pageNo, [], pasted.trim(), 'paste')
      if (!res.readable || !res.exercises.length) {
        setError(usePdf ? 'На этой странице не нашлось упражнений. Проверь страницу стрелками.' : 'Не вижу упражнений. Попробуй ещё раз.')
        return
      }
      if (usePdf && Number(pageNo)) void pdf().then((m) => m.rememberShift(book!.slot, rendered!.idx - Number(pageNo)))
      const prev = st.hw[key]
      update((s) => ({
        ...s,
        hw: { ...s.hw, [key]: { book: bookName, page: pageNo, at: new Date().toISOString(), exercises: res.exercises, answers: prev?.answers ?? {}, done: prev?.done ?? [] } },
      }))
      setPhotos([])
      setPasted('')
      onOpen(key)
    } catch (e) {
      const code = (e as { code?: string }).code ?? (e as Error).message
      setError(code === 'ai_busy' ? 'ИИ сейчас занят, попробуй через минуту.' : 'Не получилось прочитать страницу. Попробуй ещё раз.')
    } finally {
      setBusy(false)
    }
  }

  const pages = Object.entries(st.hw).sort(([, a], [, b]) => a.book.localeCompare(b.book) || Number(a.page) - Number(b.page) || a.page.localeCompare(b.page))
  const byBook = new Map<string, [string, HwPage][]>()
  for (const p of pages) byBook.set(p[1].book, [...(byBook.get(p[1].book) ?? []), p])

  const modes: [Mode, string][] = [
    ...(book ? ([['pdf', '📄 Из PDF']] as [Mode, string][]) : []),
    ['photo', '📷 Фото'],
    ['paste', '✍️ Текстом'],
  ]

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
        <h2 className="font-display text-2xl font-semibold">📝 Домашка по учебнику</h2>
        <p className="mt-1 text-sm text-mute">Выбери книгу и страницу — упражнения появятся с полями для ответов.</p>

        <p className="mt-5 font-body text-sm font-semibold">Учебник</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[...BOOKS.map((b) => b.label), 'Другая книга'].map((label, i) => {
            const idx = i < BOOKS.length ? i : -1
            return (
              <button
                key={label}
                onClick={() => {
                  setBookIdx(idx)
                  setRendered(null)
                  if (idx < 0 && mode === 'pdf') setMode('photo')
                }}
                className={`rounded-full border px-4 py-2 text-left font-body text-sm font-semibold transition-colors ${bookIdx === idx ? 'border-plum bg-plum text-paper' : 'border-line bg-sand/40 hover:border-lavender'}`}
              >
                {label}
              </button>
            )
          })}
        </div>
        {bookIdx < 0 && <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Название книги" className={`${inputCls} mt-3 w-full max-w-md`} />}

        <div className="mt-5 flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="font-body text-sm font-semibold">Страница</span>
            <input value={page} onChange={(e) => setPage(e.target.value.replace(/[^\dA-Za-z-]/g, '').slice(0, 8))} inputMode="numeric" placeholder="24" className={`${inputCls} mt-2 block w-28`} />
          </label>
          {existing && <Button onClick={() => onOpen(key)}>Открыть стр. {pageNo} →</Button>}
        </div>

        {bookName && pageNo && (
          <div className="mt-5">
            {existing && <p className="mb-2 font-body text-sm font-semibold">Или сделать заново:</p>}
            <div className="flex flex-wrap gap-1">
              {modes.map(([m, label]) => (
                <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1.5 font-body text-sm font-semibold ${mode === m || (m === 'photo' && mode === 'pdf' && !book) ? 'bg-lilac text-plum-deep' : 'text-mute hover:text-ink'}`}>
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-3">
              {usePdf && <BookPage slot={book!.slot} printed={pageNo} onPage={setRendered} />}

              {mode === 'photo' || (mode === 'pdf' && !book) ? (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    {photos.map((p, i) => (
                      <div key={i} className="relative">
                        <img src={`data:image/jpeg;base64,${p}`} alt="" className="h-28 w-20 rounded-xl border border-line object-cover" />
                        <button onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-paper" aria-label="Убрать фото">
                          ✕
                        </button>
                      </div>
                    ))}
                    {photos.length < 2 && (
                      <button onClick={() => fileRef.current?.click()} className="grid h-28 w-20 place-items-center rounded-xl border-2 border-dashed border-lavender text-center text-xs font-semibold text-plum hover:bg-lilac/40">
                        📷
                        <br />
                        {photos.length ? 'ещё' : 'фото'}
                      </button>
                    )}
                    <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addPhotos(e.target.files); e.target.value = '' }} />
                  </div>
                  <p className="mt-2 text-xs text-mute">Можно два фото, если упражнения на развороте. Снимай ровно и при хорошем свете.</p>
                </>
              ) : null}

              {mode === 'paste' && (
                <textarea value={pasted} onChange={(e) => setPasted(e.target.value.slice(0, 8000))} rows={6} placeholder={'Вставь или напиши текст упражнения, например:\n3. Completa con il verbo essere.\n1. Tu ___ italiano?\n2. Noi ___ a Roma.'} className={`${inputCls} w-full`} />
              )}
            </div>

            {ready && (
              <Button className="mt-4" onClick={() => void scan()} disabled={busy || (bookIdx < 0 && !other.trim())}>
                {busy ? 'Читаю страницу… (до минуты)' : '✨ Сделать упражнения'}
              </Button>
            )}
          </div>
        )}
        {error && <p className="mt-3 text-sm font-semibold text-warn">{error}</p>}
      </section>

      {byBook.size > 0 && (
        <section className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
          <h3 className="font-display text-xl font-semibold">Мои страницы</h3>
          {[...byBook].map(([b, list]) => (
            <div key={b} className="mt-4">
              <p className="font-body text-xs font-semibold uppercase tracking-wide text-mute">{short(b)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {list.map(([k, p]) => {
                  const all = p.done.length >= p.exercises.length
                  return (
                    <button key={k} onClick={() => onOpen(k)} className={`rounded-2xl border px-4 py-2 text-left transition-colors hover:border-lavender ${all ? 'border-good/40 bg-good/10' : 'border-line bg-sand/40'}`}>
                      <span className="block font-body font-semibold">стр. {p.page}</span>
                      <span className="block text-xs text-mute">{all ? '✓ всё сделано' : `${p.done.length}/${p.exercises.length} упр.`}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

/* The book's PDF in this browser: connect it once, then the chosen page is shown and can be nudged
   with the arrows when printed numbers and PDF pages differ. */
function BookPage({ slot, printed, onPage }: { slot: BookSlot; printed: string; onPage: (p: { page: RenderedPage; idx: number } | null) => void }) {
  const [file, setFile] = useState<File | null | undefined>(undefined) // undefined: still looking
  const [pages, setPages] = useState(0)
  const [idx, setIdx] = useState(0)
  const [img, setImg] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'loading' | 'error' | 'unsupported'>('idle')
  const input = useRef<HTMLInputElement>(null)

  // find the stored PDF for this book
  useEffect(() => {
    let live = true
    setFile(undefined)
    onPage(null)
    void pdf().then(async (m) => {
      if (!m.pdfSupported) return live && (setState('unsupported'), setFile(null))
      const f = await m.bookFile(slot)
      if (live) setFile(f)
    })
    return () => {
      live = false
    }
  }, [slot])

  // open it and jump to the printed page (plus the shift learned last time)
  useEffect(() => {
    if (!file) return
    let live = true
    void pdf().then(async (m) => {
      try {
        const doc = await m.openBook(slot, file)
        if (!live) return
        setPages(doc.numPages)
        const n = Number(printed)
        setIdx(n ? Math.min(doc.numPages, Math.max(1, n + m.pageShift(slot))) : 1)
      } catch {
        if (live) setState('error')
      }
    })
    return () => {
      live = false
    }
  }, [file, slot, printed])

  // render the current page
  useEffect(() => {
    if (!file || !idx) return
    let live = true
    setState('loading')
    onPage(null)
    const t = window.setTimeout(() => {
      void pdf().then(async (m) => {
        try {
          const page = await m.renderPage(await m.openBook(slot, file), idx)
          if (!live) return
          setImg(page.url)
          setState('idle')
          onPage({ page, idx })
        } catch {
          if (live) setState('error')
        }
      })
    }, 250)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [file, slot, idx])

  async function connect(f: File | undefined) {
    if (!f) return
    setState('saving')
    try {
      const m = await pdf()
      await m.saveBook(slot, f)
      setFile(await m.bookFile(slot))
      setState('idle')
    } catch {
      setState('error')
    }
  }

  const picker = <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { void connect(e.target.files?.[0]); e.target.value = '' }} />

  if (state === 'unsupported') return <p className="text-sm text-mute">Этот браузер не умеет хранить PDF. Открой сайт в Chrome или Safari поновее — или сделай по фото.</p>
  if (file === undefined) return <p className="text-sm text-mute">Ищу книгу…</p>
  if (!file)
    return (
      <div className="rounded-2xl border-2 border-dashed border-lavender p-4">
        <p className="font-body font-semibold">Подключи PDF этой книги</p>
        <p className="mt-1 text-sm text-mute">Один раз на этом устройстве. Файл остаётся только в твоём браузере — дальше просто выбираешь страницу.</p>
        <Button className="mt-3" variant="soft" onClick={() => input.current?.click()} disabled={state === 'saving'}>
          {state === 'saving' ? 'Сохраняю книгу…' : '📄 Выбрать PDF'}
        </Button>
        {state === 'error' && <p className="mt-2 text-sm font-semibold text-warn">Не получилось сохранить файл. Попробуй ещё раз.</p>}
        {picker}
      </div>
    )

  return (
    <div>
      <div className="flex items-center gap-2">
        <button onClick={() => setIdx((i) => Math.max(1, i - 1))} disabled={idx <= 1} className="grid h-10 w-10 place-items-center rounded-full border border-line text-lg hover:bg-lilac disabled:opacity-30" aria-label="Предыдущая страница">
          ‹
        </button>
        <span className="min-w-[7rem] text-center text-sm text-mute">{pages ? `лист ${idx} из ${pages}` : '…'}</span>
        <button onClick={() => setIdx((i) => Math.min(pages, i + 1))} disabled={!pages || idx >= pages} className="grid h-10 w-10 place-items-center rounded-full border border-line text-lg hover:bg-lilac disabled:opacity-30" aria-label="Следующая страница">
          ›
        </button>
        <button onClick={() => input.current?.click()} className="ml-auto text-xs font-semibold text-mute hover:text-plum">
          заменить PDF
        </button>
        {picker}
      </div>
      <div className="relative mt-3 max-w-sm overflow-hidden rounded-xl border border-line bg-sand/40">
        {img ? <img src={img} alt={`Страница ${idx}`} className={`block w-full transition-opacity ${state === 'loading' ? 'opacity-40' : ''}`} /> : <div className="aspect-[3/4]" />}
        {state === 'loading' && <p className="absolute inset-0 grid place-items-center text-sm font-semibold text-mute">Открываю страницу…</p>}
      </div>
      <p className="mt-2 text-xs text-mute">{state === 'error' ? 'Не получилось открыть страницу.' : 'Не та страница? Листай стрелками — в следующий раз попаду сразу.'}</p>
    </div>
  )
}

/** phone photos are huge: fit into 1600 px and re-encode as JPEG; returns base64 without the prefix */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c.toDataURL('image/jpeg', 0.85).split(',')[1]
}

/* ============================== a page ============================== */

function PageView({ page, onBack }: { page: HwPage; onBack: () => void }) {
  const key = hwKey(page.book, page.page)
  const [cur, setCur] = useState(() => Math.max(0, page.exercises.findIndex((e) => !page.done.includes(e.n))))
  const [copied, setCopied] = useState('')
  const focused = useRef<{ k: string; el: HTMLInputElement | HTMLTextAreaElement } | null>(null)
  const ex = page.exercises[cur]

  const setAnswer = (k: string, v: string) => update((s) => ({ ...s, hw: { ...s.hw, [key]: { ...s.hw[key], answers: { ...s.hw[key].answers, [k]: v } } } }))
  const toggleDone = (n: string) =>
    update((s) => {
      const p = s.hw[key]
      return { ...s, hw: { ...s.hw, [key]: { ...p, done: p.done.includes(n) ? p.done.filter((x) => x !== n) : [...p.done, n] } } }
    })

  /** puts a letter or a word from the box into the field the cursor was in */
  function insert(text: string, word = false) {
    const f = focused.current ?? (word ? firstEmpty() : null)
    if (!f) return
    const { el, k } = f
    const v = el.value
    const a = el.selectionStart ?? v.length
    const b = el.selectionEnd ?? v.length
    const add = word && a > 0 && !/\s$/.test(v.slice(0, a)) ? ` ${text}` : text
    setAnswer(k, v.slice(0, a) + add + v.slice(b))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + add.length, a + add.length)
    })
  }
  /** no field chosen yet: a word from the box goes into the first empty blank of the exercise */
  function firstEmpty() {
    const el = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-gap]')).find((i) => !i.value.trim())
    return el ? { k: el.dataset.gap!, el } : null
  }
  const track = (k: string) => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => (focused.current = { k, el: e.currentTarget })

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      window.setTimeout(() => setCopied(''), 2000)
    } catch {
      window.prompt('Скопируй текст:', text)
    }
  }

  function remove() {
    if (!window.confirm(`Удалить страницу ${page.page} вместе с ответами?`)) return
    update((s) => {
      const hw = { ...s.hw }
      delete hw[key]
      return { ...s, hw }
    })
    onBack()
  }

  return (
    <div className="space-y-5 pb-20">
      <button onClick={onBack} className="font-body text-sm font-semibold text-mute hover:text-plum">
        ← Все страницы
      </button>
      <header>
        <p className="font-body text-xs font-semibold uppercase tracking-wide text-mute">{short(page.book)}</p>
        <h2 className="font-display text-3xl font-semibold">Страница {page.page}</h2>
      </header>

      <div className="flex flex-wrap gap-2">
        {page.exercises.map((e, i) => {
          const done = page.done.includes(e.n)
          return (
            <button
              key={i}
              onClick={() => {
                focused.current = null
                setCur(i)
              }}
              className={`rounded-full border px-4 py-1.5 font-body text-sm font-semibold transition-colors ${i === cur ? 'border-plum bg-plum text-paper' : done ? 'border-good/40 bg-good/10 text-good' : 'border-line bg-paper hover:border-lavender'}`}
            >
              {done && i !== cur ? '✓ ' : ''}Es. {e.n}
            </button>
          )
        })}
      </div>

      {ex && (
        <section key={cur} className="rounded-3xl border border-line bg-paper p-5 sm:p-7">
          <p className="font-display text-xl font-semibold">
            <span className="text-plum">{ex.n}.</span> {ex.instruction}
          </p>
          {ex.ru && <p className="mt-1 text-sm text-mute">🇷🇺 {ex.ru}</p>}
          {ex.example && <p className="mt-3 rounded-xl bg-sand/60 px-3 py-2 text-sm"><span className="font-semibold text-mute">Пример: </span>{ex.example}</p>}
          {ex.bank.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2 rounded-2xl border border-dashed border-lavender p-3">
              {ex.bank.map((w, i) => (
                <button key={i} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(w, true)} className="rounded-full bg-lilac px-3 py-1 font-body text-sm font-semibold text-plum-deep hover:bg-lavender/50">
                  {w}
                </button>
              ))}
            </div>
          )}

          <ol className="mt-5 space-y-4">
            {ex.items.map((it, ii) => {
              const base = `${cur}.${ii}`
              const parts = it.text.split(GAP)
              return (
                <li key={ii} className="flex gap-3">
                  <span className="w-6 shrink-0 text-right font-body text-sm font-semibold leading-[2.6] text-mute">{ii + 1}.</span>
                  <div className="min-w-0 flex-1">
                    {it.note && <p className="mb-1 text-xs text-mute">🖼 {it.note}</p>}
                    <p className="leading-[2.6]">
                      {parts.map((t, gi) => (
                        <Fragment key={gi}>
                          {t}
                          {gi < parts.length - 1 && (
                            <input
                              value={page.answers[`${base}.${gi}`] ?? ''}
                              onChange={(e) => setAnswer(`${base}.${gi}`, e.target.value)}
                              onFocus={track(`${base}.${gi}`)}
                              data-gap={`${base}.${gi}`}
                              size={Math.max(6, (page.answers[`${base}.${gi}`] ?? '').length + 1)}
                              autoCapitalize="off"
                              autoCorrect="off"
                              spellCheck={false}
                              className="mx-1 rounded-lg border-b-2 leading-normal border-lavender bg-lilac/40 px-2 py-0.5 font-body font-semibold text-plum-deep outline-none focus:border-plum focus:bg-lilac"
                            />
                          )}
                        </Fragment>
                      ))}
                    </p>
                    {it.options.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-2">
                        {it.options.map((o) => {
                          const gaps = parts.length - 1
                          // with blanks in the line the choice goes into the first empty blank, otherwise it is the answer itself
                          const on = gaps ? Array.from({ length: gaps }, (_, g) => page.answers[`${base}.${g}`]).includes(o) : page.answers[`${base}.o`] === o
                          const pick = () => {
                            if (!gaps) return setAnswer(`${base}.o`, on ? '' : o)
                            const g = Array.from({ length: gaps }, (_, i) => i).find((i) => !page.answers[`${base}.${i}`]?.trim()) ?? 0
                            setAnswer(`${base}.${g}`, o)
                          }
                          return (
                            <button key={o} onClick={pick} className={`rounded-full border px-3 py-1 font-body text-sm font-semibold ${on ? 'border-plum bg-plum text-paper' : 'border-line hover:border-lavender'}`}>
                              {o}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    {it.free && (
                      <textarea
                        value={page.answers[`${base}.f`] ?? ''}
                        onChange={(e) => setAnswer(`${base}.f`, e.target.value)}
                        onFocus={track(`${base}.f`)}
                        rows={2}
                        placeholder="Твой ответ…"
                        className={`${inputCls} mt-1 w-full`}
                      />
                    )}
                  </div>
                </li>
              )
            })}
          </ol>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              variant={page.done.includes(ex.n) ? 'soft' : 'solid'}
              onClick={() => {
                const wasDone = page.done.includes(ex.n)
                toggleDone(ex.n)
                if (!wasDone && cur < page.exercises.length - 1) {
                  focused.current = null
                  setCur(cur + 1)
                }
              }}
            >
              {page.done.includes(ex.n) ? '✓ Сделано' : 'Готово →'}
            </Button>
            <Button variant="soft" onClick={() => void copy(exerciseText(ex, cur, page.answers), ex.n)}>
              {copied === ex.n ? 'Скопировано ✓' : '📋 Скопировать ответы'}
            </Button>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => void copy(page.exercises.map((e, i) => exerciseText(e, i, page.answers)).join('\n\n'), 'all')}>
          {copied === 'all' ? 'Скопировано ✓' : '📋 Вся страница для учителя'}
        </Button>
        <Button variant="ghost" onClick={remove}>
          🗑 Удалить страницу
        </Button>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-4xl justify-center gap-1.5">
          {ACCENTS.map((c) => (
            <button key={c} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(c)} className="h-10 w-10 rounded-xl border border-line bg-sand/50 font-body text-lg font-semibold hover:bg-lilac">
              {c}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** the exercise with the answers written in, ready to paste into a chat with the teacher */
function exerciseText(ex: HwExercise, ei: number, answers: Record<string, string>) {
  const lines = ex.items.map((it, ii) => {
    const base = `${ei}.${ii}`
    const parts = it.text.split(GAP)
    let line = parts.map((t, gi) => t + (gi < parts.length - 1 ? (answers[`${base}.${gi}`]?.trim() || '…') : '')).join('')
    if (it.options.length && parts.length === 1) line += ` — ${answers[`${base}.o`] || '…'}`
    if (it.free) line += `${line ? ' — ' : ''}${answers[`${base}.f`]?.trim() || '…'}`
    return `${ii + 1}. ${line.trim()}`
  })
  return [`Es. ${ex.n}`, ...lines].join('\n')
}
