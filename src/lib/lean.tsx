import front from '../assets/mascot/lean-front.png'
import side from '../assets/mascot/lean-side.png'
import back from '../assets/mascot/lean-back.png'
import neutral from '../assets/mascot/lean-neutral.png'
import sly from '../assets/mascot/lean-sly.png'
import happy from '../assets/mascot/lean-happy.png'
import surprised from '../assets/mascot/lean-surprised.png'
import angry from '../assets/mascot/lean-angry.png'
import lying from '../assets/mascot/lean-lying.png'
import curious from '../assets/mascot/lean-curious.png'
import paw from '../assets/mascot/lean-paw.png'
import { SantaHat } from './season'

/* ============================================================
   Lean (Лин), the fennec mascot. Friendly, a little sly, speaks to the learner on "ты".
   Poses: front / side / back (whole body), neutral, sly, happy, surprised, angry (faces),
   lying, curious (whole body), paw.
   ============================================================ */

const POSES = { front, side, back, neutral, sly, happy, surprised, angry, lying, curious, paw }
export type LeanPose = keyof typeof POSES
/** The picture file of a pose (for stacking several poses and fading between them). */
export const leanImage = (pose: LeanPose) => POSES[pose]

export function Lean({
  pose = 'neutral',
  size = 96,
  motion,
  className = '',
  alt = 'Lean',
}: {
  pose?: LeanPose
  /** height in px */
  size?: number
  motion?: 'breathe' | 'hop' | 'pop'
  className?: string
  alt?: string
}) {
  return (
    <img
      src={POSES[pose]}
      alt={alt}
      draggable={false}
      style={{ height: size, width: 'auto' }}
      className={`pointer-events-none select-none ${motion ? `lean-${motion}` : ''} ${className}`}
    />
  )
}

/** Lean with a speech bubble next to him. */
export function LeanSays({
  pose = 'neutral',
  size = 88,
  children,
  side = 'right',
  className = '',
  motion = 'breathe',
}: {
  pose?: LeanPose
  size?: number
  children: React.ReactNode
  side?: 'right' | 'top'
  className?: string
  motion?: 'breathe' | 'hop' | 'pop'
}) {
  const bubble = (
    <div className="lean-pop relative rounded-2xl border border-line bg-paper px-4 py-2.5 font-body text-[15px] leading-snug text-ink shadow-[0_8px_24px_-16px_rgba(47,42,51,0.5)]">
      {children}
      <span
        className={`absolute h-3 w-3 rotate-45 border-line bg-paper ${
          side === 'right' ? '-left-1.5 top-1/2 -translate-y-1/2 border-b border-l' : 'bottom-[-7px] left-8 border-r border-b'
        }`}
      />
    </div>
  )
  return side === 'right' ? (
    <div className={`flex items-center gap-3 ${className}`}>
      <Lean pose={pose} size={size} motion={motion} />
      {bubble}
    </div>
  ) : (
    <div className={`flex flex-col items-start gap-2 ${className}`}>
      {bubble}
      <Lean pose={pose} size={size} motion={motion} className="ml-4" />
    </div>
  )
}

/** Lean's ears as drawn on the reference sheet: tall and dark, tufted tips, dusty-pink inside,
 *  cream fur at the base. The same paths are used for the logo images (design/brand). */
export const EARS_SVG = {
  viewBox: '0 0 140 92',
  ear: 'M10 92 C7 68 9 42 15 22 L10 15 L18 17 L16 6 L24 12 L26 0 C40 21 57 50 67 88 Z',
  inner: 'M16 86 C15 66 17 46 22 30 C32 46 40 64 45 84 Z',
  fur: 'M19 92 L16 76 L22 80 L21 67 L27 75 L30 62 L33 75 L39 68 L38 80 L46 76 L43 92 Z',
}

function Ears({ className = '' }: { className?: string }) {
  const half = (
    <>
      <path d={EARS_SVG.ear} fill="#3a3237" stroke="#2f2a33" strokeWidth="2" strokeLinejoin="round" />
      <path d={EARS_SVG.inner} fill="#cdb1b3" stroke="#2f2a33" strokeOpacity=".35" strokeWidth="1.2" />
      <path d={EARS_SVG.fur} fill="#f6efe6" stroke="#2f2a33" strokeOpacity=".45" strokeWidth="1.2" strokeLinejoin="round" />
    </>
  )
  return (
    <svg viewBox={EARS_SVG.viewBox} aria-hidden="true" className={className} overflow="visible">
      {half}
      <g transform="translate(140 0) scale(-1 1)">{half}</g>
      <SantaHat />
    </svg>
  )
}

/** The EngLean wordmark: Lean's ears stand over "Lean". Scales with font-size. */
export function LeanLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-end font-display font-semibold leading-none tracking-tight text-ink ${className}`} aria-label="EngLean">
      <span aria-hidden="true">Eng</span>
      <span aria-hidden="true" className="inline-flex flex-col items-center text-plum">
        <Ears className="pointer-events-none mb-[-0.24em] w-[1.5em]" />
        Lean
      </span>
    </span>
  )
}

/** The square app mark: Lean's face on cream (the same as the site icon). */
export function LeanMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-[28%] bg-cream ring-1 ring-line ${className}`} style={{ width: size, height: size }}>
      <img src={neutral} alt="" draggable={false} style={{ height: size * 0.86, width: 'auto' }} className="pointer-events-none select-none" />
    </span>
  )
}

/** A page-wide loading state: Lean napping. */
export function LeanLoading({ text }: { text?: string }) {
  return (
    <div className="grid place-items-center gap-3 py-20 text-mute">
      <Lean pose="lying" size={70} motion="breathe" />
      {text && <p className="font-body text-sm">{text}</p>}
    </div>
  )
}

/** An empty list: Lean looking curious, with a short line. */
export function LeanEmpty({ children, pose = 'curious' }: { children: React.ReactNode; pose?: LeanPose }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <Lean pose={pose} size={110} motion="breathe" />
      <p className="max-w-sm text-mute">{children}</p>
    </div>
  )
}
