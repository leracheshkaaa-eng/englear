// Homework scan for the private Italian section: the learner sends a page of their own textbook
// (a page rendered from their PDF, a photo, or pasted text) and gets its exercises back as fields
// to type into. Nothing is stored server-side: the page is read once and the transcription goes
// back to the learner's own settings row.

export const MAX_PHOTOS = 2
export const MAX_PHOTO_BYTES = 3_000_000 // base64 length of one photo
export const MAX_HOMEWORK_TEXT = 8000

const fence = (t: string) => `"""\n${t}\n"""`
export function homeworkUser(text: string, pasted: boolean, hasImage: boolean) {
  if (pasted) return `The learner pasted the exercise text:\n${fence(text)}\nTurn it into fillable homework.`
  if (text)
    return `Here is the page. Its text layer is below (the reading order may be jumbled: use it only to get spelling and accents right, the image is authoritative):\n${fence(text)}\nTurn the page's exercises into fillable homework.`
  return hasImage ? 'Here is the page. Turn its exercises into fillable homework.' : 'No page was sent.'
}

export const HOMEWORK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['readable', 'exercises'],
  properties: {
    readable: { type: 'boolean' },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['n', 'instruction', 'ru', 'bank', 'example', 'items'],
        properties: {
          n: { type: 'string' },
          instruction: { type: 'string' },
          ru: { type: 'string' },
          bank: { type: 'array', items: { type: 'string' } },
          example: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['text', 'options', 'free', 'note'],
              properties: {
                text: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                free: { type: 'boolean' },
                note: { type: 'string' },
              },
            },
          },
        },
      },
    },
  },
}

export function homeworkSystem(book: string, page: string) {
  return `You turn a page of an Italian textbook (a rendered PDF page, a photo or pasted text) into fillable homework for the learner who owns the book. The learner speaks Russian and is at level A1–A2.

Book: ${book || 'unknown'}. Page: ${page || 'unknown'}.

Transcribe every numbered exercise on the page, in the order printed. Do not solve anything and do not invent exercises or items that are not on the page. Skip reading texts, dialogues and grammar boxes that are not exercises, unless an exercise needs them (then keep only what the items refer to).

For each exercise:
- n: its number as printed ("3", "12a"). If none is printed, number them in order.
- instruction: the instruction exactly as printed, in Italian.
- ru: one short sentence in Russian that says what to do (e.g. "Вставь глагол essere в нужной форме").
- bank: the words given in a box to choose from, if any; otherwise [].
- example: the solved example item if the book shows one (with its answer filled in), otherwise "".
- items: one entry per numbered line/sentence, without the example:
  - text: the line as printed, with every blank written as ___ (three underscores). Keep given words in brackets, e.g. "Lui ___ (essere) italiano." Keep the item number out of the text. For "match the columns" exercises make one item per left-hand entry, written as "cane → ___", and put all right-hand entries into bank.
  - options: when the learner must pick one of printed alternatives (a/b/c, "è / ha", "il / lo"), list them here and do not add ___ to text unless the line itself has a blank; otherwise [].
  - free: true when the learner has to write a whole answer or sentence of their own (answer a question, describe a picture, write about yourself); then text is the question or prompt.
  - note: when an item depends on a picture, describe the picture in a few Russian words ("на картинке: девушка пьёт кофе"); otherwise "".

If the input is not a textbook page or is too blurry to read, return readable: false and no exercises.`
}

type Ex = { n: string; instruction: string; ru: string; bank: string[]; example: string; items: { text: string; options: string[]; free: boolean; note: string }[] }

/** trims what the model returned to sane sizes */
export function cleanHomework(raw: { readable?: boolean; exercises?: Ex[] }) {
  const s = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)
  const exercises = (raw.exercises ?? []).slice(0, 20).map((e) => ({
    n: s(e.n, 12),
    instruction: s(e.instruction, 400),
    ru: s(e.ru, 300),
    bank: (e.bank ?? []).slice(0, 40).map((w) => s(w, 60)).filter(Boolean),
    example: s(e.example, 300),
    items: (e.items ?? []).slice(0, 30).map((it) => ({
      text: s(it.text, 400),
      options: (it.options ?? []).slice(0, 8).map((o) => s(o, 80)).filter(Boolean),
      free: Boolean(it.free),
      note: s(it.note, 200),
    })),
  })).filter((e) => e.items.length > 0)
  return { readable: raw.readable !== false && exercises.length > 0, exercises }
}
