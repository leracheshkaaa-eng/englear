/* The learner's own textbook PDFs, kept only in this browser (Origin Private File System):
   connected once, then any page can be rendered to an image for the homework scan.
   The files never leave the device; only the rendered page goes to the AI. */
import { GlobalWorkerOptions, PDFDataRangeTransport, getDocument, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

export type BookSlot = 'libro' | 'quaderno' | 'grammatica'
const DIR = 'it-books'

export const pdfSupported = typeof navigator !== 'undefined' && !!navigator.storage?.getDirectory

async function dir() {
  const root = await navigator.storage.getDirectory()
  return root.getDirectoryHandle(DIR, { create: true })
}

export async function bookFile(slot: BookSlot): Promise<File | null> {
  try {
    return await (await (await dir()).getFileHandle(`${slot}.pdf`)).getFile()
  } catch {
    return null
  }
}

/** copies the chosen PDF into browser storage; Safari has no createWritable, so it writes from a worker-free fallback */
export async function saveBook(slot: BookSlot, file: File) {
  const handle = await (await dir()).getFileHandle(`${slot}.pdf`, { create: true })
  const h = handle as FileSystemFileHandle & { createWritable?: () => Promise<FileSystemWritableFileStream> }
  if (h.createWritable) {
    const w = await h.createWritable()
    await file.stream().pipeTo(w)
  } else {
    await writeInWorker(slot, file)
  }
  void navigator.storage.persist?.()
  docs.delete(slot)
}

export async function removeBook(slot: BookSlot) {
  await (await dir()).removeEntry(`${slot}.pdf`).catch(() => {})
  docs.delete(slot)
}

/* Safari writes OPFS files only through a sync access handle inside a worker */
function writeInWorker(slot: BookSlot, file: File) {
  const src = `onmessage = async (e) => {
    try {
      const root = await navigator.storage.getDirectory()
      const d = await root.getDirectoryHandle('${DIR}', { create: true })
      const fh = await d.getFileHandle(e.data.name, { create: true })
      const ah = await fh.createSyncAccessHandle()
      ah.truncate(0)
      const reader = e.data.file.stream().getReader()
      let at = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        ah.write(value, { at })
        at += value.byteLength
      }
      ah.flush()
      ah.close()
      postMessage('ok')
    } catch (err) { postMessage('error: ' + err) }
  }`
  return new Promise<void>((resolve, reject) => {
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))
    w.onmessage = (e) => {
      w.terminate()
      if (e.data === 'ok') resolve()
      else reject(new Error(String(e.data)))
    }
    w.postMessage({ name: `${slot}.pdf`, file })
  })
}

/* the book is read in pieces on demand instead of loading 100 MB into memory */
class FileRange extends PDFDataRangeTransport {
  constructor(private file: File) {
    super(file.size, new Uint8Array(0))
  }
  requestDataRange(begin: number, end: number) {
    void this.file
      .slice(begin, end)
      .arrayBuffer()
      .then((b) => this.onDataRange(begin, new Uint8Array(b)))
  }
}

const docs = new Map<BookSlot, Promise<PDFDocumentProxy>>()
export function openBook(slot: BookSlot, file: File) {
  let d = docs.get(slot)
  if (!d) {
    d = getDocument({ range: new FileRange(file), disableAutoFetch: true, disableStream: true, rangeChunkSize: 1 << 20 }).promise
    d.catch(() => docs.delete(slot))
    docs.set(slot, d)
  }
  return d
}

export type RenderedPage = { jpeg: string; url: string; text: string }

/** renders a page (1-based) to a JPEG about 1600 px tall, plus its text layer if the PDF has one */
export async function renderPage(doc: PDFDocumentProxy, n: number, maxSide = 1600): Promise<RenderedPage> {
  const page = await doc.getPage(n)
  const base = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({ scale: maxSide / Math.max(base.width, base.height) })
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width)
  canvas.height = Math.round(viewport.height)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, canvas, viewport }).promise
  const url = canvas.toDataURL('image/jpeg', 0.85)
  const content = await page.getTextContent()
  const text = content.items
    .map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : ' ') : ''))
    .join('')
    .replace(/[ \t]+/g, ' ')
    .trim()
  page.cleanup()
  return { jpeg: url.split(',')[1], url, text }
}

/* printed page numbers and PDF pages differ (covers, inserts): remember the last shift per book */
const OFFSETS = 'englean.it.pdfOffset'
export function pageShift(slot: BookSlot): number {
  try {
    return Number(JSON.parse(localStorage.getItem(OFFSETS) || '{}')[slot]) || 0
  } catch {
    return 0
  }
}
export function rememberShift(slot: BookSlot, shift: number) {
  try {
    const all = JSON.parse(localStorage.getItem(OFFSETS) || '{}')
    localStorage.setItem(OFFSETS, JSON.stringify({ ...all, [slot]: shift }))
  } catch {
    // storage full or blocked: the shift is just a convenience
  }
}
