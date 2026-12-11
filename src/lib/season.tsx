import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'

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
type Pt = [number, number]

// A smooth curve through points (Catmull-Rom turned into cubic Béziers).
function smooth(pts: Pt[]) {
  let d = ''
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[i + 1]
    const p3 = pts[i + 2] ?? pts[i + 1]
    const c1x = x1 + (x2 - p0[0]) / 6
    const c1y = y1 + (y2 - p0[1]) / 6
    const c2x = x2 - (p3[0] - x1) / 6
    const c2y = y2 - (p3[1] - y1) / 6
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)} `
  }
  return d
}

// One drift drawn in real pixels (the SVG is measured, not stretched), so the
// mounds keep their shape on any card width: a slab that thins out at both
// ends, a few soft mounds of different sizes, a lumpy top, a slightly sagging
// front edge and an occasional short icicle.
const BASE = 26
function drift(seed: number, W: number) {
  let x = (seed * 7919 + 104729) % 233280
  const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280)
  const mounds = Array.from({ length: Math.max(2, Math.round(W / 90 + rnd() * 1.5)) }, () => ({
    at: 30 + rnd() * (W - 60),
    w: 18 + rnd() * 45,
    h: 5 + rnd() * 11,
  }))
  const lead = 14 + rnd() * 30
  const tail = 14 + rnd() * 30
  const slab = 6 + rnd() * 3
  const thick = (px: number) => {
    const edge = Math.sqrt(Math.min(1, Math.max(0, px / lead))) * Math.sqrt(Math.min(1, Math.max(0, (W - px) / tail)))
    let t = slab
    for (const m of mounds) t += m.h * Math.exp(-(((px - m.at) / m.w) ** 2))
    return Math.min(BASE - 2, t) * edge
  }
  const top: Pt[] = [[0, BASE]]
  for (let px = 0; px < W; ) {
    px = Math.min(W, px + 9 + rnd() * 16)
    const t = thick(px)
    top.push([px, BASE - (px < W ? Math.max(0, t + (rnd() - 0.5) * Math.min(2.6, t * 0.35)) : 0)])
  }
  const drips: { at: number; len: number; w: number }[] = []
  for (let i = 0, n = Math.max(1, Math.round(W / 170 + rnd())); i < n; i++) {
    const at = 24 + rnd() * (W - 48)
    if (thick(at) < 7 || drips.some((d) => Math.abs(d.at - at) < 30)) continue
    drips.push({ at, len: 2.5 + rnd() * 6.5, w: 2.5 + rnd() * 2.5 })
  }
  drips.sort((a, b) => b.at - a.at)
  // the front edge sags a little under the thicker parts
  const under: Pt[] = []
  for (let px = W; px > 0; ) {
    px = Math.max(0, px - (12 + rnd() * 20))
    under.push([px, BASE + (px > 0 ? Math.min(2.5, thick(px) * 0.12) + rnd() * 0.8 : 0)])
  }
  let d = `M0 ${BASE} ` + smooth(top)
  let prev: Pt = [W, BASE]
  const pts: Pt[] = [prev]
  for (const pt of under) {
    for (const dr of drips) {
      if (dr.at < prev[0] && dr.at >= pt[0]) {
        const t = (dr.at - pt[0]) / Math.max(1, prev[0] - pt[0])
        const y = pt[1] + (prev[1] - pt[1]) * t - 0.4
        pts.push([dr.at + dr.w, y], [dr.at + dr.w * 0.25, y + dr.len * 0.7], [dr.at, y + dr.len], [dr.at - dr.w * 0.2, y + dr.len * 0.55], [dr.at - dr.w * 0.6, y])
      }
    }
    pts.push(pt)
    prev = pt
  }
  d += smooth(pts).replace(/^/, `L${W} ${BASE} `)
  return d + 'Z'
}

export function SnowCap({ seed = 1, className = '' }: { seed?: number; className?: string }) {
  const id = useId().replace(/:/g, '')
  const ref = useRef<SVGSVGElement>(null)
  const [w, setW] = useState(0)
  const on = isNewYearSeason()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(Math.round(el.getBoundingClientRect().width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [on])
  if (!on) return null
  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${w || 1} 40`}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-3 -top-[22px] z-10 h-[40px] w-[calc(100%-1.5rem)] overflow-visible drop-shadow-[0_2px_2px_rgba(91,63,160,0.2)] ${className}`}
    >
      <defs>
        <linearGradient id={`snow${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.35" className="[stop-color:#ffffff]" />
          <stop offset="0.66" className="[stop-color:#f8f6fd] dark:[stop-color:#f1edfa]" />
          <stop offset="0.85" className="[stop-color:#e4ddf5] dark:[stop-color:#c9bee6]" />
        </linearGradient>
      </defs>
      {w > 40 && <path d={drift(seed, w)} fill={`url(#snow${id})`} />}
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
