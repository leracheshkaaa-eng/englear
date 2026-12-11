/* ============================================================
   Italian verb conjugation: presente, passato prossimo, futuro semplice.
   Regular verbs are built from rules (incl. -care/-gare, -ciare/-giare,
   -iare, -isc-); irregular ones list their forms.
   ============================================================ */

export type Tense = 'presente' | 'passato' | 'futuro'
export const TENSES: { id: Tense; label: string; unit: string }[] = [
  { id: 'presente', label: 'Presente', unit: 'вводный урок – урок 2' },
  { id: 'passato', label: 'Passato prossimo', unit: 'урок 4' },
  { id: 'futuro', label: 'Futuro semplice', unit: 'урок 5' },
]

export const PERSONS = ['io', 'tu', 'lui/lei', 'noi', 'voi', 'loro'] as const

export type Group = 'essere-avere' | 'are' | 'ere' | 'ire' | 'isc' | 'irregular' | 'modal' | 'reflexive'
export const GROUPS: { id: Group; label: string; hint: string }[] = [
  { id: 'essere-avere', label: 'essere и avere', hint: 'два главных глагола — их надо знать наизусть' },
  { id: 'are', label: '-are', hint: 'parlare: -o, -i, -a, -iamo, -ate, -ano' },
  { id: 'ere', label: '-ere', hint: 'leggere: -o, -i, -e, -iamo, -ete, -ono' },
  { id: 'ire', label: '-ire', hint: 'dormire: -o, -i, -e, -iamo, -ite, -ono' },
  { id: 'isc', label: '-ire с -isc-', hint: 'finire: -isco, -isci, -isce, -iamo, -ite, -iscono' },
  { id: 'modal', label: 'potere, volere, dovere', hint: 'модальные: могу, хочу, должна' },
  { id: 'irregular', label: 'неправильные', hint: 'andare, fare, venire, uscire, stare, dare…' },
  { id: 'reflexive', label: 'возвратные (-si)', hint: 'chiamarsi: mi chiamo, ti chiami, si chiama…' },
]

type Six = [string, string, string, string, string, string]

export type Verb = {
  inf: string
  ru: string
  group: Group
  /** presente, if irregular */
  pres?: Six
  /** past participle, if irregular */
  part?: string
  /** auxiliary in passato prossimo */
  aux: 'avere' | 'essere'
  /** futuro stem, if irregular (without endings), e.g. "sar" */
  fut?: string
}

export const VERBS: Verb[] = [
  // essere / avere
  { inf: 'essere', ru: 'быть', group: 'essere-avere', aux: 'essere', pres: ['sono', 'sei', 'è', 'siamo', 'siete', 'sono'], part: 'stato', fut: 'sar' },
  { inf: 'avere', ru: 'иметь', group: 'essere-avere', aux: 'avere', pres: ['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno'], fut: 'avr' },
  // -are
  { inf: 'parlare', ru: 'говорить', group: 'are', aux: 'avere' },
  { inf: 'abitare', ru: 'жить (где-то)', group: 'are', aux: 'avere' },
  { inf: 'lavorare', ru: 'работать', group: 'are', aux: 'avere' },
  { inf: 'studiare', ru: 'учиться, изучать', group: 'are', aux: 'avere' },
  { inf: 'mangiare', ru: 'есть', group: 'are', aux: 'avere' },
  { inf: 'guardare', ru: 'смотреть', group: 'are', aux: 'avere' },
  { inf: 'ascoltare', ru: 'слушать', group: 'are', aux: 'avere' },
  { inf: 'arrivare', ru: 'приезжать', group: 'are', aux: 'essere' },
  { inf: 'cercare', ru: 'искать', group: 'are', aux: 'avere' },
  { inf: 'pagare', ru: 'платить', group: 'are', aux: 'avere' },
  { inf: 'cominciare', ru: 'начинать', group: 'are', aux: 'avere' },
  { inf: 'comprare', ru: 'покупать', group: 'are', aux: 'avere' },
  { inf: 'tornare', ru: 'возвращаться', group: 'are', aux: 'essere' },
  { inf: 'giocare', ru: 'играть', group: 'are', aux: 'avere' },
  { inf: 'aspettare', ru: 'ждать', group: 'are', aux: 'avere' },
  { inf: 'entrare', ru: 'входить', group: 'are', aux: 'essere' },
  // -ere
  { inf: 'leggere', ru: 'читать', group: 'ere', aux: 'avere', part: 'letto' },
  { inf: 'scrivere', ru: 'писать', group: 'ere', aux: 'avere', part: 'scritto' },
  { inf: 'prendere', ru: 'брать', group: 'ere', aux: 'avere', part: 'preso' },
  { inf: 'vivere', ru: 'жить', group: 'ere', aux: 'avere', part: 'vissuto', fut: 'vivr' },
  { inf: 'vedere', ru: 'видеть', group: 'ere', aux: 'avere', part: 'visto', fut: 'vedr' },
  { inf: 'credere', ru: 'верить, думать', group: 'ere', aux: 'avere' },
  { inf: 'chiudere', ru: 'закрывать', group: 'ere', aux: 'avere', part: 'chiuso' },
  { inf: 'rispondere', ru: 'отвечать', group: 'ere', aux: 'avere', part: 'risposto' },
  { inf: 'mettere', ru: 'класть, надевать', group: 'ere', aux: 'avere', part: 'messo' },
  { inf: 'conoscere', ru: 'знать (кого-то)', group: 'ere', aux: 'avere', part: 'conosciuto' },
  // -ire
  { inf: 'dormire', ru: 'спать', group: 'ire', aux: 'avere' },
  { inf: 'partire', ru: 'уезжать', group: 'ire', aux: 'essere' },
  { inf: 'sentire', ru: 'слышать, чувствовать', group: 'ire', aux: 'avere' },
  { inf: 'aprire', ru: 'открывать', group: 'ire', aux: 'avere', part: 'aperto' },
  { inf: 'offrire', ru: 'угощать, предлагать', group: 'ire', aux: 'avere', part: 'offerto' },
  // -isc-
  { inf: 'finire', ru: 'заканчивать', group: 'isc', aux: 'avere' },
  { inf: 'capire', ru: 'понимать', group: 'isc', aux: 'avere' },
  { inf: 'preferire', ru: 'предпочитать', group: 'isc', aux: 'avere' },
  { inf: 'pulire', ru: 'убирать, чистить', group: 'isc', aux: 'avere' },
  { inf: 'spedire', ru: 'отправлять', group: 'isc', aux: 'avere' },
  { inf: 'costruire', ru: 'строить', group: 'isc', aux: 'avere' },
  // modals
  { inf: 'potere', ru: 'мочь', group: 'modal', aux: 'avere', pres: ['posso', 'puoi', 'può', 'possiamo', 'potete', 'possono'], fut: 'potr' },
  { inf: 'volere', ru: 'хотеть', group: 'modal', aux: 'avere', pres: ['voglio', 'vuoi', 'vuole', 'vogliamo', 'volete', 'vogliono'], fut: 'vorr' },
  { inf: 'dovere', ru: 'быть должным', group: 'modal', aux: 'avere', pres: ['devo', 'devi', 'deve', 'dobbiamo', 'dovete', 'devono'], fut: 'dovr' },
  // irregular
  { inf: 'andare', ru: 'идти, ехать', group: 'irregular', aux: 'essere', pres: ['vado', 'vai', 'va', 'andiamo', 'andate', 'vanno'], fut: 'andr' },
  { inf: 'fare', ru: 'делать', group: 'irregular', aux: 'avere', pres: ['faccio', 'fai', 'fa', 'facciamo', 'fate', 'fanno'], part: 'fatto', fut: 'far' },
  { inf: 'venire', ru: 'приходить', group: 'irregular', aux: 'essere', pres: ['vengo', 'vieni', 'viene', 'veniamo', 'venite', 'vengono'], part: 'venuto', fut: 'verr' },
  { inf: 'uscire', ru: 'выходить', group: 'irregular', aux: 'essere', pres: ['esco', 'esci', 'esce', 'usciamo', 'uscite', 'escono'] },
  { inf: 'stare', ru: 'находиться, поживать', group: 'irregular', aux: 'essere', pres: ['sto', 'stai', 'sta', 'stiamo', 'state', 'stanno'], part: 'stato', fut: 'star' },
  { inf: 'dare', ru: 'давать', group: 'irregular', aux: 'avere', pres: ['do', 'dai', 'dà', 'diamo', 'date', 'danno'], fut: 'dar' },
  { inf: 'sapere', ru: 'знать', group: 'irregular', aux: 'avere', pres: ['so', 'sai', 'sa', 'sappiamo', 'sapete', 'sanno'], fut: 'sapr' },
  { inf: 'dire', ru: 'говорить, сказать', group: 'irregular', aux: 'avere', pres: ['dico', 'dici', 'dice', 'diciamo', 'dite', 'dicono'], part: 'detto', fut: 'dir' },
  { inf: 'bere', ru: 'пить', group: 'irregular', aux: 'avere', pres: ['bevo', 'bevi', 'beve', 'beviamo', 'bevete', 'bevono'], part: 'bevuto', fut: 'berr' },
  { inf: 'rimanere', ru: 'оставаться', group: 'irregular', aux: 'essere', pres: ['rimango', 'rimani', 'rimane', 'rimaniamo', 'rimanete', 'rimangono'], part: 'rimasto', fut: 'rimarr' },
  { inf: 'tenere', ru: 'держать', group: 'irregular', aux: 'avere', pres: ['tengo', 'tieni', 'tiene', 'teniamo', 'tenete', 'tengono'], fut: 'terr' },
  { inf: 'scegliere', ru: 'выбирать', group: 'irregular', aux: 'avere', pres: ['scelgo', 'scegli', 'sceglie', 'scegliamo', 'scegliete', 'scelgono'], part: 'scelto' },
  { inf: 'salire', ru: 'подниматься', group: 'irregular', aux: 'essere', pres: ['salgo', 'sali', 'sale', 'saliamo', 'salite', 'salgono'] },
  { inf: 'piacere', ru: 'нравиться', group: 'irregular', aux: 'essere', pres: ['piaccio', 'piaci', 'piace', 'piacciamo', 'piacete', 'piacciono'], part: 'piaciuto' },
  // reflexive
  { inf: 'chiamarsi', ru: 'называться, зваться', group: 'reflexive', aux: 'essere' },
  { inf: 'alzarsi', ru: 'вставать', group: 'reflexive', aux: 'essere' },
  { inf: 'svegliarsi', ru: 'просыпаться', group: 'reflexive', aux: 'essere' },
  { inf: 'lavarsi', ru: 'умываться', group: 'reflexive', aux: 'essere' },
  { inf: 'vestirsi', ru: 'одеваться', group: 'reflexive', aux: 'essere' },
  { inf: 'divertirsi', ru: 'веселиться', group: 'reflexive', aux: 'essere' },
]

const REFL = ['mi', 'ti', 'si', 'ci', 'vi', 'si']

/** "chiamarsi" → base "chiamare" */
function baseOf(v: Verb) {
  return v.group === 'reflexive' ? v.inf.replace(/rsi$/, 're') : v.inf
}

function regularPresente(inf: string, isc: boolean): Six {
  const end = inf.slice(-3)
  const stem = inf.slice(0, -3)
  if (end === 'are') {
    const hard = /[cg]$/.test(stem) // cercare → cerchi, cerchiamo
    const soft = /[cg]i$/.test(stem) || /i$/.test(stem) // mangiare, studiare → mangi, studi
    const tuNoi = (e: string) => (hard ? stem + 'h' + e : soft ? stem.slice(0, -1) + e : stem + e)
    return [stem + 'o', tuNoi('i'), stem + 'a', tuNoi('iamo'), stem + 'ate', stem + 'ano']
  }
  if (end === 'ere') {
    // keep the spelling (leggere: leggo, leggi — the sound changes, the letters don't)
    if (stem.endsWith('gli')) return [stem + 'o', stem.slice(0, -1) + 'i', stem + 'e', stem.slice(0, -1) + 'iamo', stem + 'ete', stem + 'ono']
    return [stem + 'o', stem + 'i', stem + 'e', stem + 'iamo', stem + 'ete', stem + 'ono']
  }
  if (isc) return [stem + 'isco', stem + 'isci', stem + 'isce', stem + 'iamo', stem + 'ite', stem + 'iscono']
  return [stem + 'o', stem + 'i', stem + 'e', stem + 'iamo', stem + 'ite', stem + 'ono']
}

export function presente(v: Verb): Six {
  if (v.pres) return v.pres
  const base = baseOf(v)
  const forms = regularPresente(base, v.group === 'isc')
  if (v.group === 'reflexive') {
    // vestirsi, divertirsi → -ire verbs
    return forms.map((f, i) => `${REFL[i]} ${f}`) as Six
  }
  return forms
}

export function participle(v: Verb): string {
  if (v.part) return v.part
  const base = baseOf(v)
  const stem = base.slice(0, -3)
  const end = base.slice(-3)
  return stem + (end === 'are' ? 'ato' : end === 'ere' ? 'uto' : 'ito')
}

const AVERE = ['ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno']
const ESSERE = ['sono', 'sei', 'è', 'siamo', 'siete', 'sono']

/** Accepted answers for one person in the passato prossimo (essere verbs agree: o/a, i/e). */
export function passatoForms(v: Verb, p: number): string[] {
  const part = participle(v)
  const pre = v.group === 'reflexive' ? REFL[p] + ' ' : ''
  if (v.aux === 'avere') return [`${pre}${AVERE[p]} ${part}`]
  const stem = part.slice(0, -1)
  const ends = p < 3 ? ['o', 'a'] : ['i', 'e']
  return ends.map((e) => `${pre}${ESSERE[p]} ${stem}${e}`)
}

const FUT_END = ['ò', 'ai', 'à', 'emo', 'ete', 'anno']
export function futuroStem(v: Verb): string {
  if (v.fut) return v.fut
  const base = baseOf(v)
  const stem = base.slice(0, -3)
  const end = base.slice(-3)
  if (end === 'are') {
    if (/[cg]$/.test(stem)) return stem + 'her' // cercherò, pagherò
    if (/[cg]i$/.test(stem)) return stem.slice(0, -1) + 'er' // comincerò, mangerò
    return stem + 'er'
  }
  return stem + (end === 'ere' ? 'er' : 'ir')
}
export function futuro(v: Verb): Six {
  const stem = futuroStem(v)
  const forms = FUT_END.map((e) => stem + e)
  return (v.group === 'reflexive' ? forms.map((f, i) => `${REFL[i]} ${f}`) : forms) as Six
}

/** All accepted answers for verb × tense × person; the first one is shown as "the" answer. */
export function answers(v: Verb, tense: Tense, p: number): string[] {
  if (tense === 'presente') return [presente(v)[p]]
  if (tense === 'futuro') return [futuro(v)[p]]
  return passatoForms(v, p)
}

/** Compare ignoring case/extra spaces; apostrophe accents (e' → è) are accepted. */
export function normIt(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/a'/g, 'à').replace(/e'/g, 'è').replace(/i'/g, 'ì').replace(/o'/g, 'ò').replace(/u'/g, 'ù')
    .replace(/é/g, 'è')
}
const stripAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

export type Check = 'right' | 'accent' | 'wrong'
export function checkForm(given: string, accepted: string[]): Check {
  const g = normIt(given)
  if (accepted.some((a) => normIt(a) === g)) return 'right'
  if (accepted.some((a) => stripAccents(normIt(a)) === stripAccents(g))) return 'accent'
  return 'wrong'
}

/** Split a form into the stem and the ending to highlight it ("parl|iamo"). */
export function splitEnding(v: Verb, tense: Tense, form: string): [string, string] {
  if (tense !== 'presente' || v.pres) return [form, '']
  const words = form.split(' ')
  const last = words.pop()!
  const base = baseOf(v)
  const stem = base.slice(0, -3)
  let cut = stem.length
  while (cut > 0 && !last.startsWith(stem.slice(0, cut))) cut--
  return [[...words, last.slice(0, cut)].join(' '), last.slice(cut)]
}

export function ruleFor(v: Verb, tense: Tense): string {
  if (tense === 'passato') {
    const p = participle(v)
    return v.aux === 'essere'
      ? `essere + ${p.slice(0, -1)}o/a/i/e — причастие согласуется с подлежащим`
      : `avere + ${p}${v.part ? ' (неправильное причастие)' : ''}`
  }
  if (tense === 'futuro') return `основа «${futuroStem(v)}-» + -ò, -ai, -à, -emo, -ete, -anno${v.fut ? ' (неправильная основа)' : ''}`
  if (v.pres) return 'неправильный глагол — формы учим наизусть'
  return GROUPS.find((g) => g.id === v.group)!.hint
}
