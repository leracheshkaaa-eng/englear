import { useEffect, useRef, useSyncExternalStore } from 'react'

/* ============================================================
   New Year mode, on by itself from 1 December to 14 January:
   falling snow (can be turned off, remembered on this device), a garland under the header,
   a Santa hat on Lean's ear in the logo and a countdown card on the dashboard.
   ============================================================ */

/** Is it the New Year season (1 Dec – 14 Jan)? */
export function isNewYearSeason(d = new Date()) {
  const m = d.getMonth()
  return m === 11 || (m === 0 && d.getDate() <= 14)
}

/** Whole days left until 1 January (0 on New Year's Day and after it, until the season ends). */
export function daysToNewYear(d = new Date()) {
  if (d.getMonth() !== 11) return 0
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const ny = new Date(d.getFullYear() + 1, 0, 1)
  return Math.round((ny.getTime() - start.getTime()) / 86_400_000)
}

/* ---------------- snow on / off ---------------- */

const KEY = 'englean.snow'
const listeners = new Set<() => void>()
function readSnow() {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}
let snowOn = typeof window !== 'undefined' ? readSnow() : true

export function toggleSnow() {
  snowOn = !snowOn
  try {
    if (snowOn) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, 'off')
  } catch {
    /* private mode: works for this visit */
  }
  listeners.forEach((l) => l())
}
export function useSnow() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => snowOn,
    () => true,
  )
}

/* ---------------- falling snow ---------------- */

type Flake = { x: number; y: number; r: number; speed: number; drift: number; phase: number; alpha: number }

/** Light snow over the whole page; never catches clicks, pauses in a hidden tab, off for reduced motion. */
export function Snowfall() {
  const on = useSnow()
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!on || !isNewYearSeason()) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let w = 0
    let h = 0
    let flakes: Flake[] = []
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const make = (top: boolean): Flake => ({
      x: Math.random() * w,
      y: top ? -10 : Math.random() * h,
      r: 1.2 + Math.random() * 2.6,
      speed: 0.35 + Math.random() * 0.9,
      drift: 0.3 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.45 + Math.random() * 0.5,
    })
    function resize() {
      w = window.innerWidth
      h = window.innerHeight
      canvas!.width = w * dpr
      canvas!.height = h * dpr
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(90, (w * h) / 16000))
      flakes = Array.from({ length: n }, () => make(false))
    }
    resize()
    window.addEventListener('resize', resize)

    let raf = 0
    let t = 0
    function frame() {
      t += 0.01
      ctx!.clearRect(0, 0, w, h)
      // white flakes vanish on the light sand background, so in the light theme they are lavender
      const dark = document.documentElement.classList.contains('dark')
      ctx!.fillStyle = dark ? '#ffffff' : '#a28fd6'
      for (const f of flakes) {
        f.y += f.speed
        f.x += Math.sin(t * f.drift + f.phase) * 0.4
        if (f.y > h + 10) Object.assign(f, make(true))
        if (f.x > w + 10) f.x = -10
        if (f.x < -10) f.x = w + 10
        ctx!.globalAlpha = f.alpha * (dark ? 0.8 : 0.55)
        ctx!.beginPath()
        ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx!.fill()
      }
      raf = requestAnimationFrame(frame)
    }
    const onVisible = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [on])

  if (!on || !isNewYearSeason()) return null
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />
}

/* ---------------- garland ---------------- */

const BULBS = ['#e0574a', '#ffd77a', '#6cc59b', '#9a86c9', '#f3a3b5']

/** A string of twinkling lights. By default it hangs under the header; pass a className to hang it elsewhere
 *  (the element must be positioned, e.g. "relative h-5" in the flow or "absolute inset-x-6 top-0" on a card). */
export function Garland({ className = 'absolute inset-x-0 top-full h-5', count = 28 }: { className?: string; count?: number }) {
  if (!isNewYearSeason()) return null
  const n = count
  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${className}`}>
      <svg viewBox={`0 0 ${n * 40} 20`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-3 w-full">
        <path d={Array.from({ length: n }, (_, i) => `${i === 0 ? 'M0 1' : ''} Q${i * 40 + 20} 14 ${i * 40 + 40} 1`).join(' ')} fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-ink" />
      </svg>
      <div className="absolute inset-x-0 top-0 flex justify-around">
        {Array.from({ length: n }, (_, i) => (
          <span
            key={i}
            className="ny-bulb mt-[7px] block h-2.5 w-[7px] rounded-b-full rounded-t-[3px]"
            style={{ background: BULBS[i % BULBS.length], color: BULBS[i % BULBS.length], animationDelay: `${(i % 5) * 0.37}s` }}
          />
        ))}
      </div>
    </div>
  )
}

/* ---------------- snow caps ---------------- */

/** A bumpy snow line for the top edge of a box, different for every seed: round lumps on top,
 *  a few small drips below. Coordinates are 0..200 × 0..30. */
function capPath(seed: number) {
  let x = seed * 9301 + 49297
  const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280)
  const lumps = 9 + Math.floor(rnd() * 4)
  let d = 'M0 20 '
  for (let i = 0; i < lumps; i++) {
    const x0 = (i / lumps) * 200
    const x1 = ((i + 1) / lumps) * 200
    const top = 1 + rnd() * 7
    d += `C${x0 + (x1 - x0) * 0.1} ${top} ${x0 + (x1 - x0) * 0.9} ${top} ${x1} ${13 + rnd() * 4} `
  }
  // the bottom edge, right to left, with three drips
  const drips = [0.15 + rnd() * 0.15, 0.45 + rnd() * 0.15, 0.75 + rnd() * 0.12].map((f) => f * 200)
  d += 'L200 21 '
  for (const dx of [...drips].reverse()) d += `L${dx + 4} 21 Q${dx + 2} ${26 + rnd() * 3} ${dx} 21 `
  return d + 'L0 21 Z'
}

/** Snow lying on top of a box. Put it inside an element with `relative`; it overhangs the top edge a little. */
export function SnowCap({ seed = 1, className = '' }: { seed?: number; className?: string }) {
  if (!isNewYearSeason()) return null
  return (
    <svg
      viewBox="0 0 200 30"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-3 -top-[14px] z-10 h-7 w-[calc(100%-1.5rem)] drop-shadow-[0_2px_2px_rgba(91,63,160,0.22)] ${className}`}
    >
      <path d={capPath(seed)} className="fill-white stroke-[#cfc3ea] dark:fill-[#ece6f7] dark:stroke-transparent" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** A Santa hat for the left ear of the logo, in the ears' own SVG coordinates (viewBox 0 0 140 92). */
export function SantaHat() {
  if (!isNewYearSeason()) return null
  return (
    <g transform="rotate(-18 26 6)">
      <path d="M12 12 C16 -6 30 -16 44 -10 C38 -6 34 0 38 12 Z" fill="#d6453c" stroke="#2f2a33" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="9" y="9" width="32" height="8" rx="4" fill="#fbf7f0" stroke="#2f2a33" strokeWidth="1.4" />
      <circle cx="45" cy="-9" r="5" fill="#fbf7f0" stroke="#2f2a33" strokeWidth="1.4" />
    </g>
  )
}
