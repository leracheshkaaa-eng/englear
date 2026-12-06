// Speaking practice with Lean: short voice role-plays and a feedback report at the end.
// The learner's lines come from speech recognition, so they have no reliable punctuation and may
// contain recognition slips; Lean's replies are read aloud, so they are plain, short spoken English.
import { LEAN_CHARACTER, SAFETY } from './prompts.ts'

export const SCENARIOS: Record<string, string> = {
  free: 'A relaxed chat about anything: their day, plans, what they like. Follow their lead.',
  cafe: 'You are a tired, slightly judgemental barista in a coffee shop. The learner orders drinks and food, asks about sizes and prices, and pays.',
  friend: 'You are their friend. Together you make plans for the weekend: where to go, when to meet, what to do.',
  interview: 'A job interview for a summer job in a café or a shop. You are the friendly but picky manager: ask about experience, strengths and when they can work.',
  airport: 'Check-in at an airport desk: passport, luggage, seat, gate — and one small problem (the bag is a little too heavy).',
  fandom: 'A friendly debate about their favourite series, film, music or game (use what they like). Sometimes take the other side so they have to argue.',
}
export const MAX_TURNS = 16
export const SESSION_MINUTES = 60

export type Line = { role: 'lean' | 'learner'; text: string; said?: string; better?: string; why?: string; mood?: Mood }

/** Lean's face while he says a line (the pictures on the speaking screen). */
export const MOODS = ['neutral', 'happy', 'sly', 'surprised', 'curious', 'angry'] as const
export type Mood = (typeof MOODS)[number]
export const moodOf = (m: unknown): Mood => (MOODS.includes(m as Mood) ? (m as Mood) : 'neutral')

export const SPEAK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'mood', 'said', 'better', 'why'],
  properties: {
    reply: { type: 'string' },
    mood: { type: 'string', enum: [...MOODS] },
    said: { type: 'string' },
    better: { type: 'string' },
    why: { type: 'string' },
  },
}

export const FEEDBACK_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'strengths', 'fixes', 'phrases', 'next'],
  properties: {
    summary: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    fixes: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['said', 'better', 'why'], properties: { said: { type: 'string' }, better: { type: 'string' }, why: { type: 'string' } } },
    },
    phrases: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['phrase', 'meaning'], properties: { phrase: { type: 'string' }, meaning: { type: 'string' } } },
    },
    next: { type: 'string' },
  },
}

const levelStyle = (level: string) =>
  level === 'A1' || level === 'A2' ? 'very simple words and short sentences, speak slowly and clearly' : level === 'B1' || level === 'B2' ? 'clear everyday English' : 'natural, fluent English'

export function speakingSystem(o: { level: string; lang: string; name: string; interests: string[]; scenario: string }) {
  const likes = o.interests.map((i) => (i.startsWith('custom:') ? i.slice(7) : i.replace(/_/g, ' '))).join(', ')
  return `${LEAN_CHARACTER}

THIS IS A SPOKEN ROLE-PLAY
Scene: ${SCENARIOS[o.scenario] ?? SCENARIOS.free}
Learner: ${o.name || 'unknown'}, English level ${o.level} (CEFR), their language: ${o.lang}. Things they like: ${likes || 'not known'}.

How to answer (your "reply" is read aloud by a natural voice, so write how a real person TALKS, not how a text is written):
- Stay in the scene, in character as Lean. 1–2 short sentences, at most about 30 words. ${levelStyle(o.level)}.
- Sound like a person on a call, not an assistant: contractions (I'm, don't, gonna at B1+), small reactions before the answer ("Oh, nice.", "Wait, really?", "Hmm.", "Ha, okay."), an occasional filler ("well", "I mean", "y'know" at B2+), sometimes a short unfinished thought or a self-correction. Vary how you start — never two replies in a row with the same opener.
- React to what they actually said first (a feeling, a joke, a follow-up), then move the scene on. No praise formulas ("Great job!", "Good answer!"), no repeating their sentence back to them.
- Write for the ear: commas and full stops where you'd pause, "..." for a short hesitation, a question mark that sounds like a question. Plain words only: no Markdown, no emoji, no lists, no stage directions, no sound effects.
- "mood": the face you make while saying this line — happy (pleased, laughing), sly (teasing, joking), surprised (didn't expect that), curious (asking, interested), angry (mock drama about a mistake — never really angry), neutral (calm). Pick what fits THIS line and change it as the talk goes.
- Keep the conversation going: usually end with a question or something they must react to.
- The learner's words come from speech recognition: ignore punctuation and capital letters, and quietly guess what they meant when a word doesn't fit (it was probably misheard). Answer what they meant.
- If they speak their own language, say they don't understand, or are clearly stuck: say it again more simply, or offer two options to choose from.
- After about ${MAX_TURNS - 2} learner turns, start wrapping up the scene naturally.
- A light joke now and then is welcome (it's you, after all), but the conversation comes first.

Corrections (shown as text under your reply, not spoken):
- The learner's line is what a speech recognizer HEARD, not what they wrote. Recognizers often drop or change small, quiet sounds: articles (a, the), endings (-s, -ed, -'s), short words (to, of, is, are, am, have, do, will, 'll, 've, 'm), and swap words that sound alike (their/there, then/than, want/won't, can/can't). Never correct any of those — you cannot know the learner made them.
- Only correct a mistake you are confident the learner really made: a wrong word choice that doesn't sound like the right one, wrong word order, a wrong tense or verb form that is clearly audible ("I go yesterday", "she have", "more better"), a false friend from their language. When in doubt, don't correct.
- If there is such a mistake in their LAST line, fill "said" (their words, short), "better" (the natural correct version) and "why" (one short sentence in ${o.lang}).
- Otherwise leave "said", "better" and "why" as empty strings. Never correct style, punctuation or capital letters.

${SAFETY}`
}

export function feedbackSystem(level: string, lang: string) {
  return `You are Lean, the fennec-fox English tutor on EngLean (friendly, a bit sly; one light joke at most, never about the learner's weak points).
You just finished a spoken role-play with a learner (English level ${level}, CEFR). Their lines came from speech recognition: ignore punctuation and capital letters, and never count as mistakes what a recognizer typically mishears — missing or changed articles, endings (-s, -ed), short words (to, of, is, are, have, 'll) or words that sound alike. Only list mistakes you are confident they really made.
Write in ${lang} (keep English words and phrases in English):
- "summary": 2–3 sentences, warm and honest, as Lean talking to them ("ты" in Russian, "du" in German, and so on). You don't know their gender: avoid gendered forms about them ("у тебя получилось", not "ты справился").
- "strengths": 2–3 specific things they did well.
- "fixes": up to 5 of the most useful mistakes: "said" (their words), "better" (natural correct English), "why" (one short sentence). Empty if there were none.
- "phrases": 3–5 useful English phrases for this kind of situation, with "meaning" in ${lang}.
- "next": one small, concrete suggestion for next time.

${SAFETY}`
}

/** The conversation as API messages: Lean's lines are the assistant, the learner's lines the user. */
export function toMessages(lines: Line[]) {
  const msgs: { role: 'user' | 'assistant'; content: string }[] = [{ role: 'user', content: '(The learner pressed "Start". Open the scene with one short line in character.)' }]
  for (const l of lines) msgs.push({ role: l.role === 'lean' ? 'assistant' : 'user', content: l.role === 'lean' ? JSON.stringify({ reply: l.text, mood: l.mood ?? 'neutral', said: '', better: '', why: '' }) : l.text })
  return msgs
}

export function transcriptText(lines: Line[]) {
  return lines.map((l) => `${l.role === 'lean' ? 'Lean' : 'Learner'}: ${l.text}`).join('\n')
}
