import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CEFR_LEVELS, type CefrLevel } from '../lib/config'
import { leanImage } from '../lib/lean'
import { Button } from '../lib/ui'

/* ============================================================
   "Share my result" for the placement test: draws a story-sized picture
   (1080×1920) with the level, the per-level bars, Lean and the test link,
   then opens the phone's share sheet. Where sharing files is not supported
   (most desktops), the picture is downloaded and the text with the link is copied.
   ============================================================ */

const TEST_URL = 'https://www.englean.app/test'
const C = { sand: '#f3ebdd', paper: '#fbf7f0', lilac: '#ece4fa', plum: '#5b3fa0', deep: '#3d2a70', ink: '#2c2438', mute: '#736b82', line: '#e4dccc', warn: '#e3b3a0', honey: '#ffd77a' }

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Text that wraps onto several centred lines; returns the y under the last line. */
function wrapCentered(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lineH: number) {
  const words = text.split(' ')
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, y)
      line = w
      y += lineH
    } else line = test
  }
  if (line) ctx.fillText(line, cx, y)
  return y + lineH
}

export async function drawCard(opts: { level: CefrLevel; levelName: string; scores: number[]; pass: number; title: string; cta: string }) {
  await Promise.all([document.fonts.load('600 80px Fraunces'), document.fonts.load('600 40px "DM Sans"')]).catch(() => {})
  const W = 1080
  const H = 1920
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const display = 'Fraunces, Georgia, serif'
  const body = '"DM Sans", system-ui, sans-serif'

  // background with two soft blobs
  ctx.fillStyle = C.sand
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = C.lilac
  ctx.beginPath()
  ctx.arc(W - 80, 320, 340, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#f3cfc9'
  ctx.beginPath()
  ctx.arc(60, H - 200, 300, 0, Math.PI * 2)
  ctx.fill()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  // logo
  ctx.fillStyle = C.plum
  ctx.font = `600 64px ${display}`
  ctx.fillText('EngLean', W / 2, 220)

  // card
  const cx = 90
  const cy = 300
  const cw = W - 180
  const ch = 1180
  ctx.save()
  ctx.shadowColor = 'rgba(47,42,51,0.18)'
  ctx.shadowBlur = 60
  ctx.shadowOffsetY = 24
  ctx.fillStyle = C.paper
  roundRect(ctx, cx, cy, cw, ch, 64)
  ctx.fill()
  ctx.restore()

  // Lean on top of the card
  try {
    const lean = await loadImage(leanImage('happy'))
    const lh = 360
    const lw = (lean.width / lean.height) * lh
    ctx.drawImage(lean, W / 2 - lw / 2, cy + 50, lw, lh)
  } catch {
    /* no picture: the card works without Lean */
  }

  ctx.fillStyle = C.mute
  ctx.font = `600 48px ${body}`
  let y = wrapCentered(ctx, opts.title, W / 2, cy + 470, cw - 120, 60)

  // the level
  ctx.fillStyle = C.plum
  ctx.font = `600 300px ${display}`
  ctx.fillText(opts.level, W / 2, y + 250)
  ctx.fillStyle = C.ink
  ctx.font = `600 64px ${display}`
  y = wrapCentered(ctx, opts.levelName, W / 2, y + 360, cw - 120, 76)

  // per-level bars
  const gap = 18
  const bw = (cw - 160 - gap * 5) / 6
  const by = cy + ch - 170
  CEFR_LEVELS.forEach((l, i) => {
    const s = opts.scores[i]
    const x = cx + 80 + i * (bw + gap)
    ctx.fillStyle = s === undefined ? C.line : s >= opts.pass ? C.plum : C.warn
    roundRect(ctx, x, by, bw, 22, 11)
    ctx.fill()
    ctx.fillStyle = l === opts.level ? C.plum : C.mute
    ctx.font = `700 40px ${body}`
    ctx.fillText(l, x + bw / 2, by + 82)
  })

  // call to action
  ctx.fillStyle = C.deep
  ctx.font = `600 54px ${display}`
  // a question and its answer go on their own lines
  y = cy + ch + 150
  for (const part of opts.cta.split(/(?<=[?？])\s*/)) y = wrapCentered(ctx, part, W / 2, y, W - 140, 66)
  const url = 'englean.app/test'
  ctx.font = `700 54px ${body}`
  const uw = ctx.measureText(url).width + 100
  ctx.fillStyle = C.plum
  roundRect(ctx, W / 2 - uw / 2, y + 10, uw, 110, 55)
  ctx.fill()
  ctx.fillStyle = C.paper
  ctx.fillText(url, W / 2, y + 83)

  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'))
}

export function ShareResult({ level, scores, pass }: { level: CefrLevel; scores: number[]; pass: number }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  async function share() {
    setBusy(true)
    setNote('')
    const text = t('placement.shareText', { level })
    try {
      const blob = await drawCard({
        level,
        levelName: t(`placement.names.${level}`),
        scores,
        pass,
        title: t('placement.shareTitle'),
        cta: t('placement.shareCta'),
      })
      const file = new File([blob], `englean-${level}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: `${text} ${TEST_URL}` })
        } catch (e) {
          if ((e as Error).name !== 'AbortError') throw e
        }
        return
      }
      // desktop: save the picture and copy the text with the link
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      await navigator.clipboard?.writeText(`${text} ${TEST_URL}`).catch(() => {})
      setNote(t('placement.shareSaved'))
    } catch {
      setNote(t('placement.shareFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="soft" onClick={share} disabled={busy}>
        📤 {t('placement.share')}
      </Button>
      {note && <p className="w-full text-sm text-mute">{note}</p>}
    </>
  )
}
