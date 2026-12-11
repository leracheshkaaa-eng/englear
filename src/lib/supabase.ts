import { createClient } from '@supabase/supabase-js'
import { projectId, publicAnonKey } from '../../utils/supabase/info'
import { accentFor, DEFAULT_ACCENT, type Accent } from './accents'

export const SUPABASE_URL = `https://${projectId}.supabase.co`
export const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/make-server-526ae811`

// Browser client: anon key + the signed-in user's JWT. RLS enforces access.
export const supabase = createClient(SUPABASE_URL, publicAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true },
})

/** Call the privileged edge function with the current user's access token. */
export async function callFunction(path: string, options: RequestInit = {}) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token ?? publicAnonKey
  const res = await fetch(`${FUNCTION_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`)
  return json
}

/* ---------- Speech (English only; never receives explanations/Russian) ----------
   1. Cloud voice: the Google voice of the chosen accent (American English by
      default), synthesized once by the "tts" edge function and cached as a
      public MP3, so it sounds the same everywhere.
   2. Fallback: the browser's own speech synthesis with a consistently chosen
      voice (used for guests on new texts, offline, or before TTS is configured). */

// Must match rateOf() in supabase/functions/tts/index.ts (voice + rate + text form the cache key).
const TTS_RATE = 0.9
/** Lean's own voice on the speaking screen (Google Chirp 3 HD), at normal speed. */
export const LEAN_VOICE = 'en-US-Chirp3-HD-Puck'
const rateOf = (voice: string) => (voice === LEAN_VOICE ? 1 : TTS_RATE)
let accent: Accent = DEFAULT_ACCENT

/** Use the voice of this accent (user_settings.accent) from now on. */
/** Italian section (admin only): speak Italian with the browser's Italian voice. The cloud voice
 *  is English-only for now (the tts function would answer with its default voice). */
let italian = false
export function setItalianSpeech(on: boolean) {
  if (italian === on) return
  italian = on
  browserVoice = undefined
}
export function setSpeechAccent(code: string | null | undefined) {
  const next = accentFor(code)
  if (next.code === accent.code) return
  accent = next
  browserVoice = undefined
}
const TTS_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/tts`
const TTS_FILES_URL = `${SUPABASE_URL}/storage/v1/object/public/tts-audio/`

const audioUrls = new Map<string, string>() // voice|text -> MP3 that played fine
const noCloudAudio = new Set<string>() // texts a guest cannot generate
let cloudDisabled = false // TTS not configured on the server: skip it this session
let currentAudio: HTMLAudioElement | null = null
let currentEnd: (() => void) | null = null // "finished" callback of what is playing now
let playSeq = 0 // only the latest click may start playing

let speed = 1 // listening player: 0.75× / 1× / 1.25×, on top of TTS_RATE

/* Phones (iOS Safari above all) allow sound only from a tap. Finding the right file takes a
   moment, so the tap would be "used up" before play(). The fix: one shared <audio> element and
   the browser voice are unlocked during the first tap anywhere (and during every speak()),
   after which they may play later too. */
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
let sharedAudio: HTMLAudioElement | null = null
let unlocked = false
function audioElement(): HTMLAudioElement {
  if (!sharedAudio) sharedAudio = new Audio()
  return sharedAudio
}
function unlockAudio() {
  if (unlocked || typeof window === 'undefined') return
  unlocked = true
  try {
    const a = audioElement()
    a.src = SILENT_WAV
    a.play().catch(() => (unlocked = false)) // still blocked: try again on the next tap
  } catch {
    unlocked = false
  }
  if ('speechSynthesis' in window) {
    try {
      const u = new SpeechSynthesisUtterance(' ')
      u.volume = 0
      speechSynthesis.speak(u)
    } catch {
      // no browser voice: nothing to unlock
    }
  }
}
if (typeof window !== 'undefined') {
  const onFirstTap = () => {
    unlockAudio()
    if (unlocked) for (const ev of ['pointerdown', 'touchend', 'keydown']) window.removeEventListener(ev, onFirstTap, true)
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, onFirstTap, true)
}

/** Speak English text. `onEnd` fires once when playback ends, fails or is replaced. `rate` = speed, 1 is normal.
    `voice` overrides the accent's voice (Lean speaks with LEAN_VOICE). */
export function speak(text: string, onEnd?: () => void, rate = 1, voice?: string) {
  speed = rate
  if (typeof window === 'undefined') return onEnd?.()
  unlockAudio() // we are inside the tap here
  const clean = text.trim().replace(/\s+/g, ' ')
  if (!clean) return onEnd?.()
  stopSpeech()
  let ended = false
  const end = () => {
    if (ended) return
    ended = true
    if (currentEnd === end) currentEnd = null
    onEnd?.()
  }
  currentEnd = end
  const seq = ++playSeq
  if (italian) return speakWithBrowser(clean, end)
  const v = voice ?? accent.ttsVoice
  ;(voice ? Promise.reject(new Error('own voice')) : playRecorded(clean, seq, end))
    .catch(() => (seq === playSeq ? playCloud(clean, v, seq, end) : end()))
    .catch(() => {
      if (seq === playSeq) speakWithBrowser(clean, end)
      else end()
    })
}

/* Recorded audio: listening scripts voiced once with an open-source voice (Piper, LJSpeech —
   public domain), the speed matched to the lesson's level. Stored as tts-audio/rec/<sha256(text)>.mp3;
   rec/index.json lists what exists, so other texts never wait for a missing file. */
const REC_URL = `${TTS_FILES_URL}rec/`
let recorded: Promise<Set<string>> | null = null
function recordedTexts(): Promise<Set<string>> {
  if (!recorded) {
    recorded = fetch(`${REC_URL}index.json`)
      .then((r) => (r.ok ? r.json() : { hashes: [] }))
      .then((j: { hashes?: string[] }) => new Set(j.hashes ?? []))
      .catch(() => new Set<string>())
  }
  return recorded
}
async function sha256(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}
async function playRecorded(text: string, seq: number, onEnd: () => void) {
  const h = await sha256(text)
  if (!(await recordedTexts()).has(h)) throw new Error('not recorded')
  await playUrl(`${REC_URL}${h}.mp3`, seq, onEnd)
}

/** Stop whatever is being spoken (its onEnd fires). */
export function stopSpeaking() {
  if (typeof window === 'undefined') return
  playSeq++
  stopSpeech()
}

function stopSpeech() {
  if (currentAudio) {
    currentAudio.onended = null
    currentAudio.pause()
  }
  currentAudio = null
  if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel()
  currentEnd?.()
}

async function ttsKey(voice: string, text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${voice}|${rateOf(voice)}|${text}`))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function playCloud(text: string, voice: string, seq: number, onEnd: () => void) {
  if (cloudDisabled || noCloudAudio.has(text)) throw new Error('no cloud audio')
  const cacheKey = `${voice}|${text}`
  let url = audioUrls.get(cacheKey) ?? `${TTS_FILES_URL}${await ttsKey(voice, text)}.mp3`
  try {
    await playUrl(url, seq, onEnd)
  } catch {
    if (seq !== playSeq) return onEnd()
    url = await generateAudio(text, voice) // not cached yet: create it once
    await playUrl(url, seq, onEnd)
  }
  audioUrls.set(cacheKey, url)
}

async function playUrl(url: string, seq: number, onEnd: () => void) {
  if (seq !== playSeq) return onEnd()
  // always the same (unlocked) element: a new Audio() would need a fresh tap on phones
  const audio = audioElement()
  audio.onended = null
  audio.pause()
  audio.src = url
  audio.playbackRate = speed
  currentAudio = audio
  await audio.play() // rejects if the file does not exist
  audio.playbackRate = speed // some browsers reset it when a new source loads
  audio.onended = onEnd
  if (seq !== playSeq) {
    audio.pause() // a newer click won while this was loading
    onEnd()
  }
}

async function generateAudio(text: string, voice: string): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) {
    noCloudAudio.add(text)
    throw new Error('guest')
  }
  const res = await fetch(TTS_FUNCTION_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: publicAnonKey },
    body: JSON.stringify({ text, voice }),
  })
  if (res.status === 503) cloudDisabled = true
  if (!res.ok) throw new Error(`tts ${res.status}`)
  return (await res.json()).url as string
}

// Browser fallback: always prefer the same, clearest available voice of the accent.
const PREFERRED_VOICES = [/natural/i, /samantha/i, /google us english/i, /aria|jenny|zira/i]
const PREFERRED_IT_VOICES = [/federica|emma|alice|федерика|эмма|элис/i, /google italiano/i, /elsa|isabella|natural/i]
const speechLang = () => (italian ? 'it-IT' : accent.browserLang)
let browserVoice: SpeechSynthesisVoice | null | undefined
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  speechSynthesis.addEventListener?.('voiceschanged', () => (browserVoice = undefined))
}

function pickBrowserVoice(): SpeechSynthesisVoice | null {
  const lang = speechLang().toLowerCase()
  const us = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang))
  for (const re of italian ? PREFERRED_IT_VOICES : PREFERRED_VOICES) {
    const v = us.find((x) => re.test(x.name))
    if (v) return v
  }
  return us.find((v) => v.localService) ?? us[0] ?? null
}

function speakWithBrowser(text: string, onEnd: () => void) {
  if (!('speechSynthesis' in window)) return onEnd()
  if (!browserVoice) browserVoice = pickBrowserVoice()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = speechLang()
  u.rate = TTS_RATE * speed
  if (browserVoice) u.voice = browserVoice
  u.onend = onEnd
  u.onerror = onEnd
  // Chrome may garble speech queued right after cancel(); give it a moment.
  if (speechSynthesis.speaking || speechSynthesis.pending) {
    speechSynthesis.cancel()
    setTimeout(() => speechSynthesis.speak(u), 60)
  } else {
    speechSynthesis.speak(u)
  }
}

/* ---------- Audio prewarm (admin) ----------
   Creates the cached MP3 for every text that does not have one yet, so students
   never wait for the first synthesis. Stops early if cloud TTS is not configured. */
export type PrewarmResult = { total: number; ready: number; created: number; failed: number; notConfigured: boolean }

export async function prewarmSpeech(texts: string[], onProgress?: (done: number, total: number) => void): Promise<PrewarmResult> {
  const unique = [...new Set(texts.map((t) => t.trim().replace(/\s+/g, ' ')).filter(Boolean))]
  const result: PrewarmResult = { total: unique.length, ready: 0, created: 0, failed: 0, notConfigured: false }
  let next = 0
  let done = 0
  async function worker() {
    while (next < unique.length && !result.notConfigured) {
      const text = unique[next++]
      try {
        const url = `${TTS_FILES_URL}${await ttsKey(accent.ttsVoice, text)}.mp3`
        const head = await fetch(url, { method: 'HEAD' })
        if (head.ok) result.ready++
        else {
          await generateAudio(text, accent.ttsVoice)
          result.created++
          result.ready++
        }
      } catch {
        if (cloudDisabled) result.notConfigured = true
        else result.failed++
      }
      onProgress?.(++done, unique.length)
    }
  }
  await Promise.all([worker(), worker(), worker()])
  return result
}
