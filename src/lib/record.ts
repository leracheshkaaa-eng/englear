// Records the microphone as a 16 kHz mono WAV for server-side speech recognition (the `stt` function).
// Plain PCM works in every browser (MediaRecorder gives WebM in Chrome but MP4 in Safari, and the
// recognizer cannot read both), and a 30-second answer is only about 1 MB.

const RATE = 16000
const MAX_SECONDS = 30

export const canRecord = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)

/** Start recording. `onLevel` gets 0–1 loudness for a meter; `onEnd` gets the WAV (null if nothing was said). */
export function record(o: { onLevel?: (level: number) => void; onEnd: (wav: Blob | null) => void; onError: (code: string) => void }) {
  let stopped = false
  let finish = () => {}
  const stop = () => {
    if (stopped) return
    stopped = true
    finish()
  }

  ;(async () => {
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch (e) {
      o.onError(e instanceof DOMException && e.name === 'NotAllowedError' ? 'not-allowed' : 'start-failed')
      return
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const source = ctx.createMediaStreamSource(stream)
    // ScriptProcessor is old but works everywhere, and a few seconds of speech need nothing more.
    const node = ctx.createScriptProcessor(4096, 1, 1)
    const chunks: Float32Array[] = []
    let loudest = 0
    node.onaudioprocess = (e) => {
      if (stopped) return
      const data = new Float32Array(e.inputBuffer.getChannelData(0))
      chunks.push(data)
      let sum = 0
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i]
      const level = Math.min(1, Math.sqrt(sum / data.length) * 6)
      loudest = Math.max(loudest, level)
      o.onLevel?.(level)
    }
    source.connect(node)
    node.connect(ctx.destination)
    const timer = setTimeout(stop, MAX_SECONDS * 1000)

    finish = () => {
      clearTimeout(timer)
      node.disconnect()
      source.disconnect()
      stream.getTracks().forEach((t) => t.stop())
      const rate = ctx.sampleRate
      ctx.close().catch(() => {})
      if (loudest < 0.04) return o.onEnd(null) // silence: nothing to recognise
      o.onEnd(toWav(downsample(join(chunks), rate, RATE), RATE))
    }
    if (stopped) finish() // stop() came while the microphone was starting
  })()

  return stop
}

function join(chunks: Float32Array[]) {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0))
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}

function downsample(data: Float32Array, from: number, to: number) {
  if (from === to) return data
  const ratio = from / to
  const out = new Float32Array(Math.floor(data.length / ratio))
  for (let i = 0; i < out.length; i++) {
    // average the samples that fall into this output sample (a simple low-pass)
    const start = Math.floor(i * ratio)
    const end = Math.min(data.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = start; j < end; j++) sum += data[j]
    out[i] = sum / Math.max(1, end - start)
  }
  return out
}

function toWav(samples: Float32Array, rate: number) {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const str = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + samples.length * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // mono
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Blob([buf], { type: 'audio/wav' })
}
