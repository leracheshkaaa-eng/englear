import * as I from '../lib/icons'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as api from '../lib/api'
import type { AiKindStatus, SpeakingFeedback, SpeakingFix, SpeakingMood, SpeakingScenario } from '../lib/api'
import { LeanSays, leanImage, type LeanPose } from '../lib/lean'
import { canListen, listen } from '../lib/listen'
import { canRecord, record } from '../lib/record'
import { LEAN_VOICE, speak, stopSpeaking } from '../lib/supabase'
import { Button, inputCls } from '../lib/ui'
import { CostLine, ErrorLine } from './ai'

/* ============================================================
   Speaking practice: a voice role-play with Lean, then a short report.
   The learner talks (browser speech recognition) or types; Lean answers aloud.
   ============================================================ */

const SCENARIO_ICONS: Record<SpeakingScenario, I.Icon> = { free: I.IconChat, cafe: I.IconCafe, friend: I.IconParty, interview: I.IconWork, airport: I.IconTravel, fandom: I.IconFandom }
function ScenarioIcon({ s, className }: { s: SpeakingScenario; className?: string }) {
  const C = SCENARIO_ICONS[s]
  return <C className={className} />
}
type Line = { role: 'lean' | 'learner'; text: string; fix?: SpeakingFix | null; mood?: SpeakingMood }
type Phase = 'idle' | 'listening' | 'thinking' | 'speaking'

// Answers are recorded and recognised by Google on the server (far better with accents); if that is
// not configured, the browser's own recognition is used for the rest of the visit.
let serverStt = true
const canTalk = () => canRecord() || canListen()

export function Speaking({ status, plus, onSpent, onShop }: { status: AiKindStatus | null; plus: boolean; onSpent: () => void; onShop: () => void }) {
  const { t } = useTranslation()
  const [scenario, setScenario] = useState<SpeakingScenario>('free')
  const [session, setSession] = useState<string | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [left, setLeft] = useState(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const [heard, setHeard] = useState('')
  const [typed, setTyped] = useState('')
  const [typing, setTyping] = useState(!canTalk())
  const [level, setLevel] = useState(0)
  // listening practice: Lean's lines are hidden (blurred) until tapped; remembered on this device
  const [hideText, setHideText] = useState(() => {
    try {
      return localStorage.getItem('englean.speaking.hideText') === '1'
    } catch {
      return false
    }
  })
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const toggleHide = () =>
    setHideText((v) => {
      try {
        localStorage.setItem('englean.speaking.hideText', v ? '0' : '1')
      } catch {
        // private mode: just for this visit
      }
      setRevealed(new Set())
      return !v
    })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<SpeakingFeedback | null | undefined>(undefined)
  const stopRef = useRef<(() => void) | null>(null)
  const linesRef = useRef<Line[]>([])
  const micId = useRef(0) // each recording's id; a closed one's late callbacks are ignored
  /** Close the microphone without sending what it heard (finish, replay, leaving). */
  const dropMic = () => {
    if (!stopRef.current) return
    micId.current++
    stopRef.current()
    stopRef.current = null
    setLevel(0)
    setHeard('')
    setPhase((p) => (p === 'listening' ? 'idle' : p))
  }
  const bottom = useRef<HTMLDivElement>(null)

  // braces matter: newer browsers return a promise from scrollIntoView, and React must not get it back
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [lines, phase])
  useEffect(() => () => (dropMic(), cutSpeech()), [])
  useEffect(() => {
    linesRef.current = lines // the recorder's callback runs later and needs the latest lines
  }, [lines])

  const [mood, setMood] = useState<SpeakingMood>('neutral')
  // After Lean finishes a line the microphone opens by itself, so the learner just answers.
  // sayId tells a line that played to the end from one cut short (the mic tap, finish, leaving).
  const sayId = useRef(0)
  const autoListen = useRef<() => void>(() => {})
  autoListen.current = () => {
    if (session && !typing && !busy && left > 0 && feedback === undefined && serverStt && canRecord()) startListening()
  }
  const cutSpeech = () => {
    sayId.current++
    stopSpeaking()
  }
  const say = (text: string, m?: SpeakingMood, thenListen = true) => {
    dropMic()
    if (m) setMood(m)
    setPhase('speaking')
    const id = ++sayId.current
    speak(
      text,
      () => {
        setPhase((p) => (p === 'speaking' ? 'idle' : p))
        if (thenListen && id === sayId.current) setTimeout(() => autoListen.current(), 250)
      },
      1,
      LEAN_VOICE,
    )
  }

  async function start() {
    setErr('')
    setBusy(true)
    try {
      const res = await api.aiSpeakingStart(scenario)
      setSession(res.session_id)
      setLines([{ role: 'lean', text: res.reply, mood: res.mood }])
      setLeft(res.turns_left)
      setFeedback(undefined)
      onSpent()
      say(res.reply, res.mood ?? 'happy')
    } catch (e) {
      setErr(e instanceof api.AiError ? e.code : 'ai_failed')
    } finally {
      setBusy(false)
    }
  }

  async function send(text: string) {
    const said = text.trim()
    if (!said || !session) return
    setErr('')
    setHeard('')
    setTyped('')
    setLines((l) => [...l, { role: 'learner', text: said }])
    setPhase('thinking')
    try {
      const res = await api.aiSpeakingTurn(session, said)
      setLines((l) => {
        const next = [...l]
        next[next.length - 1] = { ...next[next.length - 1], fix: res.fix }
        return [...next, { role: 'lean', text: res.reply, mood: res.mood }]
      })
      setLeft(res.turns_left)
      say(res.reply, res.mood ?? 'neutral')
    } catch (e) {
      setPhase('idle')
      setLines((l) => l.slice(0, -1))
      setErr(e instanceof api.AiError ? e.code : 'ai_failed')
    }
  }

  function toggleMic() {
    if (phase === 'listening') {
      stopRef.current?.()
      return
    }
    startListening()
  }

  function startListening() {
    if (stopRef.current) return // already listening
    cutSpeech()
    const mic = ++micId.current
    setErr('')
    setHeard('')
    setPhase('listening')
    if (serverStt && canRecord()) {
      setLevel(0)
      stopRef.current = record({
        onLevel: setLevel,
        onEnd: async (wav) => {
          if (mic !== micId.current) return
          stopRef.current = null
          setLevel(0)
          if (!wav) {
            setPhase('idle')
            setErr('not_heard')
            return
          }
          setPhase('thinking')
          try {
            const lastLean = [...linesRef.current].reverse().find((l) => l.role === 'lean')?.text ?? ''
            const text = await api.transcribe(wav, lastLean)
            if (text) return send(text)
            setPhase('idle')
            setErr('not_heard')
          } catch (e) {
            setPhase('idle')
            if (e instanceof api.AiError && e.code === 'stt_not_configured') serverStt = false
            setErr('not_heard')
          }
        },
        onError: (code) => {
          if (mic !== micId.current) return
          stopRef.current = null
          setPhase('idle')
          setErr(code === 'not-allowed' ? 'mic_denied' : 'mic_failed')
        },
      })
      return
    }
    stopRef.current = listen({
      onText: setHeard,
      onEnd: (text) => {
        if (mic !== micId.current) return
        stopRef.current = null
        if (text) send(text)
        else {
          setPhase('idle')
          setErr('not_heard')
        }
      },
      onError: (code) => {
        if (mic !== micId.current || code === 'no-speech' || code === 'aborted') return
        setPhase('idle')
        setErr(code === 'not-allowed' || code === 'service-not-allowed' ? 'mic_denied' : 'mic_failed')
        if (code === 'not-supported') setTyping(true)
      },
    })
  }

  async function finish() {
    if (!session) return
    dropMic()
    cutSpeech()
    setBusy(true)
    try {
      const res = await api.aiSpeakingEnd(session)
      setFeedback(res.feedback)
    } catch (e) {
      setErr(e instanceof api.AiError ? e.code : 'ai_failed')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    dropMic()
    cutSpeech()
    setSession(null)
    setLines([])
    setFeedback(undefined)
    setErr('')
    setPhase('idle')
  }

  /* ---------- pick a scene ---------- */
  if (!session)
    return (
      <div className="mt-5 space-y-4">
        <LeanSays pose="sly" size={80}>
          {t('ai.speaking.intro')}
        </LeanSays>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {api.SPEAKING_SCENARIOS.map((s) => (
            <button
              key={s}
              onClick={() => setScenario(s)}
              className={`rounded-2xl border p-4 text-left transition ${scenario === s ? 'border-plum bg-lilac/50' : 'border-line bg-paper hover:border-lavender'}`}
            >
              <span className="text-2xl text-plum"><ScenarioIcon s={s} /></span>
              <span className="mt-1 block font-display text-lg font-semibold">{t(`ai.speaking.scenarios.${s}.title`)}</span>
              <span className="text-sm text-mute">{t(`ai.speaking.scenarios.${s}.desc`)}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={start} disabled={busy} className="px-6 py-3">
            {busy ? t('ai.speaking.starting') : <><I.IconMic /> {t('ai.speaking.start')}</>}
          </Button>
          <CostLine s={status} plus={plus} kind="speaking" />
        </div>
        {!canTalk() && <p className="text-sm text-mute">{t('ai.speaking.noMic')}</p>}
        {err && <SpeakErr code={err} onShop={onShop} />}
      </div>
    )

  /* ---------- the report ---------- */
  if (feedback !== undefined)
    return (
      <div className="mt-5 space-y-4">
        {feedback ? <Report f={feedback} /> : <p className="text-mute">{t('ai.speaking.noReport')}</p>}
        <Button onClick={reset}>{t('ai.speaking.again')}</Button>
      </div>
    )

  /* ---------- the conversation ---------- */
  // Lean's face: his mood while he talks (and right after), curious while listening, sly while thinking
  const pose: LeanPose = phase === 'listening' ? 'curious' : phase === 'thinking' ? 'sly' : mood
  const current = [...lines].reverse().find((l) => l.role === 'lean')
  return (
    <div className="mt-5 grid gap-4 md:grid-cols-[minmax(260px,360px)_1fr]">
      <aside className="relative flex flex-col items-center overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#f8f5fd] to-[#fbf1f2] dark:from-[#231c31] dark:to-[#2a1e2b] px-4 pt-5 pb-4">
        <p className="z-10 text-xs text-mute">
          <ScenarioIcon s={scenario} className="text-plum" /> {t(`ai.speaking.scenarios.${scenario}.title`)} · {t('ai.speaking.turnsLeft', { n: left })}
        </p>
        <LeanStage pose={pose} phase={phase} />
        <p className="z-10 -mt-1 text-sm font-semibold text-plum">
          {phase === 'thinking' ? (
            <span className="lean-dots text-xl leading-none" aria-label={t(`ai.speaking.phase.${phase}`)}>
              <span>•</span><span>•</span><span>•</span>
            </span>
          ) : (
            t(`ai.speaking.phase.${phase}`)
          )}
        </p>
        {current && phase !== 'thinking' && (phase !== 'listening' || hideText) &&
          (hideText ? (
            <button
              onClick={() => say(current.text, current.mood)}
              className="z-10 mt-3 inline-flex items-center gap-2 rounded-2xl bg-paper/90 px-4 py-2.5 text-[15px] text-plum shadow-sm hover:bg-paper"
            >
              <I.IconSound /> {t('ai.speaking.replay')}
            </button>
          ) : (
            <p className="z-10 mt-3 w-full rounded-2xl bg-paper/90 px-4 py-2.5 text-center text-[15px] leading-relaxed shadow-sm md:text-base">{current.text}</p>
          ))}
        <button onClick={toggleHide} className="z-10 mt-3 inline-flex items-center gap-1.5 text-xs text-mute hover:text-ink">
          {hideText ? <I.IconEye /> : <I.IconEyeOff />} {hideText ? t('ai.speaking.showText') : t('ai.speaking.hideText')}
        </button>
        {phase === 'listening' && <p className="z-10 mt-3 w-full rounded-2xl bg-plum/90 px-4 py-2.5 text-center text-[15px] italic text-paper">{heard || '…'}</p>}
      </aside>

      <div className="flex min-h-[50vh] flex-col rounded-2xl border border-line bg-paper">
        <div className="flex-1 space-y-3 overflow-y-auto p-4 md:max-h-[55vh]">
          {lines.map((l, i) => (
            <div key={i} className={`flex flex-col ${l.role === 'learner' ? 'items-end' : 'items-start'}`}>
              <div className={`flex max-w-[85%] items-start gap-2 rounded-2xl px-4 py-2 text-[15px] leading-relaxed ${l.role === 'learner' ? 'bg-plum text-paper' : 'bg-lilac/60 text-ink'}`}>
                {l.role === 'lean' && hideText && !revealed.has(i) ? (
                  <button
                    onClick={() => setRevealed((r) => new Set(r).add(i))}
                    title={t('ai.speaking.tapToReveal')}
                    className="select-none text-left blur-[5px]"
                    aria-label={t('ai.speaking.tapToReveal')}
                  >
                    {l.text}
                  </button>
                ) : (
                  <span>{l.text}</span>
                )}
                {l.role === 'lean' && (
                  <button onClick={() => say(l.text, l.mood, false)} title={t('ai.speaking.replay')} className="shrink-0 text-plum opacity-60 hover:opacity-100">
                    <I.IconSound />
                  </button>
                )}
              </div>
              {l.fix && (
                <p className="mt-1 max-w-[85%] rounded-xl bg-honey/30 px-3 py-1.5 text-sm">
                  <I.IconTasks className="text-plum" /> <b>{l.fix.better}</b> <span className="text-mute">— {l.fix.why}</span>
                </p>
              )}
            </div>
          ))}
          {phase === 'thinking' && <p className="text-sm text-mute">{t('ai.thinking')}</p>}
          <div ref={bottom} />
        </div>

        <div className="space-y-2 border-t border-line p-3">
          {err && <SpeakErr code={err} onShop={onShop} />}
          {left <= 0 ? (
            <p className="text-sm text-mute">{t('ai.speaking.over')}</p>
          ) : typing ? (
            <div className="flex gap-2">
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value.slice(0, 400))}
                onKeyDown={(e) => e.key === 'Enter' && phase !== 'thinking' && send(typed)}
                placeholder={t('ai.speaking.typePlaceholder')}
                className={`${inputCls} min-w-0 flex-1`}
              />
              <Button onClick={() => send(typed)} disabled={phase === 'thinking' || !typed.trim()}>
                {t('ai.send')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <button
                onClick={toggleMic}
                disabled={phase === 'thinking'}
                style={phase === 'listening' ? { boxShadow: `0 0 0 ${4 + Math.round(level * 18)}px rgba(180, 85, 47, 0.25)` } : undefined}
                className={`grid h-16 w-16 place-items-center rounded-full text-2xl text-paper shadow-lg transition ${phase === 'listening' ? 'bg-warn' : 'bg-plum hover:scale-105'} disabled:opacity-50`}
                aria-label={t('ai.speaking.mic')}
              >
                {phase === 'listening' ? <I.IconStop /> : <I.IconMic />}
              </button>
              <p className="text-xs text-mute">{phase === 'listening' ? t('ai.speaking.tapToSend') : t('ai.speaking.tapToTalk')}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            {canTalk() && (
              <button onClick={() => setTyping((v) => !v)} className="text-mute hover:text-ink">
                {typing ? <><I.IconMic /> {t('ai.speaking.useMic')}</> : <><I.IconKeyboard /> {t('ai.speaking.typeInstead')}</>}
              </button>
            )}
            <Button variant="soft" onClick={finish} disabled={busy || phase === 'thinking'}>
              {busy ? t('ai.speaking.reporting') : t('ai.speaking.finish')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* Lean on the speaking screen: every face is stacked and preloaded, the current one fades in, so his
   emotion changes smoothly. He bobs while talking and tilts his ears while listening. */
const STAGE_POSES: LeanPose[] = ['neutral', 'happy', 'sly', 'surprised', 'curious', 'angry']
function LeanStage({ pose, phase }: { pose: LeanPose; phase: Phase }) {
  const motion = phase === 'speaking' ? 'lean-talk' : phase === 'listening' ? 'lean-listen' : 'lean-breathe'
  return (
    <div className="relative my-2 grid h-[190px] w-full place-items-center md:h-[260px]">
      <div className="absolute bottom-1 h-[150px] w-[150px] rounded-full bg-[#a593d6]/80 dark:bg-[#5d4b93]/80 md:h-[210px] md:w-[210px]" />
      <div className={`relative h-full w-full ${motion}`}>
        {STAGE_POSES.map((p) => (
          <img
            key={p}
            src={leanImage(p)}
            alt={p === pose ? 'Lean' : ''}
            aria-hidden={p !== pose}
            draggable={false}
            className={`pointer-events-none absolute bottom-0 left-1/2 h-[175px] w-auto -translate-x-1/2 select-none transition-all duration-300 ease-out md:h-[240px] ${p === pose ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}
          />
        ))}
      </div>
    </div>
  )
}

function SpeakErr({ code, onShop }: { code: string; onShop: () => void }) {
  const { t } = useTranslation()
  if (code === 'not_heard' || code === 'mic_denied' || code === 'mic_failed' || code === 'session_over')
    return <p className="text-sm text-warn">{t(`ai.speaking.errors.${code}`)}</p>
  return <ErrorLine code={code} onShop={onShop} />
}

function Report({ f }: { f: SpeakingFeedback }) {
  const { t } = useTranslation()
  const card = 'rounded-2xl border border-line bg-paper p-5'
  return (
    <>
      <div className={card}>
        <LeanSays pose="happy" size={80}>
          {f.summary}
        </LeanSays>
      </div>
      {f.strengths.length > 0 && (
        <div className={card}>
          <h3 className="mb-2 font-display text-xl font-semibold"><I.IconStrength className="text-plum" /> {t('ai.speaking.strengths')}</h3>
          <ul className="list-disc space-y-1 pl-5">
            {f.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {f.fixes.length > 0 && (
        <div className={card}>
          <h3 className="mb-2 font-display text-xl font-semibold"><I.IconTasks className="text-plum" /> {t('ai.speaking.fixes')}</h3>
          <div className="space-y-3">
            {f.fixes.map((x, i) => (
              <div key={i}>
                <p className="text-sm text-mute line-through">{x.said}</p>
                <p className="font-semibold">
                  {x.better}{' '}
                  <button onClick={() => speak(x.better)} className="text-sm text-plum opacity-60 hover:opacity-100">
                    <I.IconSound />
                  </button>
                </p>
                <p className="text-sm text-mute">{x.why}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {f.phrases.length > 0 && (
        <div className={card}>
          <h3 className="mb-2 font-display text-xl font-semibold"><I.IconSpeak className="text-plum" /> {t('ai.speaking.phrases')}</h3>
          <div className="space-y-2">
            {f.phrases.map((p, i) => (
              <button key={i} onClick={() => speak(p.phrase)} className="block w-full rounded-xl bg-lilac/40 px-3 py-2 text-left hover:bg-lilac/70">
                <b>{p.phrase}</b> <span className="text-sm text-mute">— {p.meaning}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {f.next && <p className="rounded-2xl bg-cream px-4 py-3"><I.IconTarget className="text-plum" /> {f.next}</p>}
    </>
  )
}
