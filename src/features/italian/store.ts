/* Progress of the Italian section, kept in user_settings.extra.it (own row, RLS),
   mirrored in localStorage so the page opens instantly and survives a bad connection. */
import { useSyncExternalStore } from 'react'
import { supabase } from '../../lib/supabase'

export type Box = { box: number; due: number }
export type OwnCard = { id: string; it: string; ru: string }
export type HwItem = { text: string; options: string[]; free: boolean; note: string }
export type HwExercise = { n: string; instruction: string; ru: string; bank: string[]; example: string; items: HwItem[] }
/** a scanned textbook page: its exercises, the learner's answers (`${ex}.${item}.${gap}`) and the exercises marked done */
export type HwPage = { book: string; page: string; at: string; exercises: HwExercise[]; answers: Record<string, string>; done: string[] }
export const hwKey = (book: string, page: string) => `${book}|${page}`

export type ItState = {
  /** finished lessons: best score */
  done: Record<string, { score: number; total: number; at: string }>
  /** conjugation memory: `${tense}|${inf}|${person}` */
  verbs: Record<string, Box>
  /** word memory: the Italian side of a card */
  words: Record<string, Box>
  /** cards added by hand */
  cards: OwnCard[]
  /** homework pages by hwKey */
  hw: Record<string, HwPage>
}
const EMPTY: ItState = { done: {}, verbs: {}, words: {}, cards: [], hw: {} }
const LS = 'englean.it'

let state: ItState = read()
let userId: string | null = null
const subs = new Set<() => void>()
let timer: number | undefined

function read(): ItState {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(LS) || '{}') }
  } catch {
    return EMPTY
  }
}

export async function loadItalian(uid: string) {
  userId = uid
  const { data } = await supabase.from('user_settings').select('extra').eq('user_id', uid).maybeSingle()
  const remote = (data?.extra as { it?: Partial<ItState> } | null)?.it
  if (remote) {
    // the newer side wins per field: merge maps, keep the longer card list
    state = {
      done: { ...remote.done, ...state.done },
      verbs: { ...remote.verbs, ...state.verbs },
      words: { ...remote.words, ...state.words },
      hw: { ...remote.hw, ...state.hw },
      cards: (remote.cards?.length ?? 0) >= state.cards.length ? (remote.cards ?? []) : state.cards,
    }
    localStorage.setItem(LS, JSON.stringify(state))
    subs.forEach((f) => f())
  }
}

async function save() {
  if (!userId) return
  const { data } = await supabase.from('user_settings').select('extra').eq('user_id', userId).maybeSingle()
  const extra = { ...((data?.extra as Record<string, unknown> | null) ?? {}), it: state }
  await supabase.from('user_settings').upsert({ user_id: userId, extra })
}

export function update(f: (s: ItState) => ItState) {
  state = f(state)
  localStorage.setItem(LS, JSON.stringify(state))
  subs.forEach((fn) => fn())
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void save().catch(() => {}), 1500)
}

export function useItalian(): ItState {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state,
  )
}

/* Leitner boxes: a right answer moves the item up (seen again later), a wrong one back to box 0. */
const DAY = 86_400_000
const INTERVALS = [0, 1, 2, 4, 8, 16, 32]
export function nextBox(b: Box | undefined, right: boolean): Box {
  const box = right ? Math.min((b?.box ?? 0) + 1, INTERVALS.length - 1) : 0
  return { box, due: Date.now() + INTERVALS[box] * DAY }
}
export const isDue = (b: Box | undefined) => !b || b.due <= Date.now()
