/* ============================================================
   Italian A1 course, following the order of Nuovissimo Progetto italiano 1
   (Unità introduttiva → Unità 5) with grammar cross-references to
   "Una grammatica italiana per tutti 1". All explanations and exercises are
   written for EngLean (in Russian), not copied from the books.
   ============================================================ */
import { stableShuffle, type Exercise } from '../../lib/exercises'

export type Block =
  | { h: string }
  | { p: string }
  | { table: string[][]; head?: false }
  | { ex: [string, string][] }
  | { tip: string }

export type Word = [it: string, ru: string]

export type ItLesson = {
  id: string
  title: string
  ru: string
  /** chapter of the grammar book to read alongside */
  book?: string
  theory: Block[]
  exercises: Exercise[]
  words: Word[]
}

export type Unit = {
  id: string
  n: string
  title: string
  ru: string
  topics: string
  lessons: ItLesson[]
}

/* ---------- exercise helpers ---------- */

const ACC: Record<string, string> = { à: "a'", è: "e'", é: "e'", ì: "i'", ò: "o'", ù: "u'" }
const withApostrophe = (s: string) => s.replace(/[àèéìòù]/g, (c) => ACC[c])

/** fill: the prompt has ___ ; answers separated by | ; "è" also accepts "e'" */
function fill(prompt: string, answers: string, explanation = ''): Exercise {
  const list = answers.split('|').map((s) => s.trim()).filter(Boolean)
  const accept = [...new Set([...list.slice(1), ...list.map(withApostrophe)])].filter((a) => a !== list[0])
  return { type: 'fill', prompt, answer: list[0], ...(accept.length ? { accept } : {}), explanation }
}
/** choice: options separated by / , the right one starts with * */
function choice(prompt: string, options: string, explanation = ''): Exercise {
  let answer = ''
  const opts = options.split('/').map((o) => {
    const t = o.trim()
    if (t.startsWith('*')) answer = t.slice(1).trim()
    return t.replace(/^\*/, '').trim()
  })
  return { type: 'choice', prompt, options: stableShuffle(opts), answer, explanation }
}
function order(sentence: string, explanation = ''): Exercise {
  const items = sentence.split('|').map((s) => s.trim())
  return { type: 'order', prompt: '', items: stableShuffle(items), unit: items.every((x) => !/\s/.test(x)) ? 'word' : 'sentence', order: items, explanation }
}
function match(pairs: string, explanation = ''): Exercise {
  const p: Record<string, string> = {}
  for (const x of pairs.split('|')) {
    const [l, r] = x.split('=').map((s) => s.trim())
    p[l] = r
  }
  return { type: 'match', prompt: '', left: Object.keys(p), right: stableShuffle(Object.values(p)), pairs: p, explanation }
}
function listen(text: string, explanation = ''): Exercise {
  return { type: 'listen', text, explanation }
}
function tf(prompt: string, answer: boolean, explanation = ''): Exercise {
  return { type: 'truefalse', prompt, options: ['true', 'false'], answer: answer ? 'true' : 'false', explanation }
}
/** dialogue: "A: text >> B: Io (sono) Anna." — the word in brackets is the gap */
function dialogue(raw: string, explanation = ''): Exercise {
  const lines = raw.split('>>').map((seg) => {
    const m = seg.trim().match(/^([^:]+):\s*(.*)$/)
    let text = m ? m[2].trim() : seg.trim()
    const a = text.match(/\(([^)]+)\)/)
    if (a) text = text.replace(/\s*\([^)]+\)\s*/, ' ___ ').replace(/\s+/g, ' ').replace(/ ___ ([.,!?])/, ' ___$1').trim()
    return { speaker: m ? m[1].trim() : '', text, answer: a ? a[1].trim() : undefined }
  })
  return { type: 'dialogue', lines, explanation }
}

/* ============================================================
   Unità introduttiva — Benvenuti!
   ============================================================ */

const alfabeto: ItLesson = {
  id: 'intro-1',
  title: 'Alfabeto e pronuncia',
  ru: 'Алфавит и чтение',
  book: 'вводная часть учебника, раздел A',
  theory: [
    { p: 'В итальянском алфавите **21 буква**. Ещё 5 — **j, k, w, x, y** — встречаются только в иностранных словах (jeans, yogurt, taxi).' },
    { p: 'Хорошая новость: почти всё читается так, как пишется. Ударение чаще всего на **предпоследний** слог: ra-**gaz**-zo, a-**mi**-ca. Если ударение на последнем слоге, над буквой стоит значок: città, caffè, perché.' },
    { h: 'C и G — главное правило' },
    { table: [
      ['', 'перед a, o, u', 'перед e, i', 'с h перед e, i'],
      ['C', 'ка, ко, ку — casa, cosa, cuore', 'ч — cena, ciao', 'к — che, chiave'],
      ['G', 'га, го, гу — gatto, gonna', 'дж — gelato, giro', 'г — spaghetti, ghiaccio'],
    ] },
    { tip: '**H** в итальянском никогда не читается. Она нужна, чтобы c и g перед e/i остались «твёрдыми»: chi = «ки», ghi = «ги».' },
    { p: 'Буква **i** после c/g перед a, o, u не читается отдельно, а только смягчает: **cia**o = «чао», **gio**rno = «джорно».' },
    { h: 'Особые сочетания' },
    { table: [
      ['пишем', 'читаем', 'пример'],
      ['sca, sco, scu', 'ска, ско, ску', 'scuola, tedesco'],
      ['sce, sci', 'ше, ши', 'pesce, sci'],
      ['sche, schi', 'ске, ски', 'schema, tedeschi'],
      ['gn', 'нь', 'gnocchi, Spagna, bagno'],
      ['gli', 'ль (мягкое)', 'famiglia, figlio, luglio'],
      ['z', 'ц или дз', 'pizza, zero'],
    ] },
    { h: 'Двойные согласные' },
    { p: 'Двойную согласную держим чуть дольше — от этого может меняться смысл: **pala** (лопата) — **palla** (мяч), **nono** (девятый) — **nonno** (дедушка).' },
  ],
  exercises: [
    choice('Как читается «ciao»?', '*чао / сиао / као'),
    choice('В каком слове звук [ч]?', '*cena / casa / chiave', 'c + e/i = «ч». В chiave есть h, поэтому «к».'),
    choice('В каком слове звук [к]?', '*chiesa / ciao / cinema', 'ch + e/i = «к».'),
    choice('Как читается «gelato»?', '*джелато / гелато / желато', 'g + e/i = «дж».'),
    choice('Как читается «spaghetti»?', '*спагетти / спаджетти / спахетти', 'gh + e/i = твёрдое «г».'),
    choice('Как читается «pesce»?', '*пеше / песке / песче', 'sc + e/i = «ш».'),
    choice('Как читается «famiglia»?', '*фамилья / фамиглия / фамигла', 'gli = мягкое «ль».'),
    choice('Как читается «gnocchi»?', '*ньокки / гноччи / гнокки'),
    match('ch + e/i = к | gn = нь | gli = ль | sc + e/i = ш | g + e/i = дж'),
    choice('Какое слово значит «дедушка»?', '*nonno / nono', 'Двойная n — дольше: nonno.'),
    listen('ciao'),
    listen('grazie'),
    listen('famiglia'),
    listen('spaghetti'),
  ],
  words: [
    ['ciao', 'привет / пока'], ['grazie', 'спасибо'], ['prego', 'пожалуйста (в ответ)'], ['per favore', 'пожалуйста (просьба)'],
    ['sì', 'да'], ['no', 'нет'], ['la casa', 'дом'], ['la cena', 'ужин'], ['la chiave', 'ключ'], ['il gelato', 'мороженое'],
    ['la scuola', 'школа'], ['il pesce', 'рыба'], ['la famiglia', 'семья'], ['il figlio', 'сын'], ['il bagno', 'ванная'],
    ['la pizza', 'пицца'], ['il nonno', 'дедушка'], ['la palla', 'мяч'], ['il caffè', 'кофе'], ['la città', 'город'],
  ],
}

const genere: ItLesson = {
  id: 'intro-2',
  title: 'Italiano o italiana?',
  ru: 'Мужской и женский род, единственное и множественное число',
  book: 'Una grammatica per tutti: «I nomi: genere e numero», «Aggettivi»',
  theory: [
    { p: 'У каждого существительного есть род — **мужской** или **женский**. Обычно его видно по окончанию.' },
    { table: [
      ['', 'единственное', 'множественное', 'пример'],
      ['мужской', '-o', '-i', 'libro → libri'],
      ['женский', '-a', '-e', 'casa → case'],
      ['м. или ж.', '-e', '-i', 'studente → studenti, chiave → chiavi'],
    ] },
    { tip: 'На **-e** бывают и мужские, и женские слова: il giornale (м.), la notte (ж.). Род таких слов запоминаем вместе с артиклем.' },
    { h: 'Прилагательные' },
    { p: 'Прилагательное стоит **после** существительного и согласуется с ним в роде и числе.' },
    { ex: [['un ragazzo alto', 'высокий парень'], ['una ragazza alta', 'высокая девушка'], ['ragazzi alti', 'высокие парни'], ['ragazze alte', 'высокие девушки']] },
    { p: 'Прилагательные на **-e** одинаковы для обоих родов: -e → -i.' },
    { ex: [['uno studente inglese', 'английский студент'], ['una studentessa inglese', 'английская студентка'], ['studenti inglesi', 'английские студенты']] },
    { h: 'Слова, которые не меняются' },
    { p: 'Во множественном числе **не меняются**:' },
    { ex: [['il caffè → i caffè', 'ударение на последнем слоге'], ['la città → le città', ''], ['il bar → i bar, lo sport → gli sport', 'иностранные слова'], ['la foto → le foto, l’auto → le auto, il cinema → i cinema', 'сокращённые слова']] },
    { tip: 'Ловушка: **il problema → i problemi** — мужской род, хотя оканчивается на -a. Так же il tema, il programma, il turista (м.) → i turisti.' },
  ],
  exercises: [
    fill('il libro → i ___', 'libri'),
    fill('la casa → le ___', 'case'),
    fill('lo studente → gli ___', 'studenti'),
    fill('la notte → le ___', 'notti', 'Слова на -e во множественном числе получают -i, и мужские, и женские.'),
    fill('il caffè → i ___', 'caffè', 'Ударение на последний слог — слово не меняется.'),
    fill('la città → le ___', 'città'),
    fill('il problema → i ___', 'problemi', 'Problema — мужской род: il problema, i problemi.'),
    fill('Maria è ___. (alto)', 'alta', 'Maria — женский род, единственное число: -a.'),
    fill('Gino e Paolo sono ___. (italiano)', 'italiani'),
    fill('Le ragazze sono ___. (bello)', 'belle'),
    fill('Anna è ___. (inglese)', 'inglese', 'Прилагательные на -e одинаковы для мужского и женского рода.'),
    choice('Какое слово женского рода?', '*finestra / libro / treno'),
    choice('Множественное число от «gelato piccolo»:', '*gelati piccoli / gelate piccole / gelati piccole'),
    choice('Множественное число от «borsa rossa»:', '*borse rosse / borsi rossi / borse rossi'),
    tf('«Sport» во множественном числе — «sporti».', false, 'Иностранные слова не меняются: gli sport.'),
  ],
  words: [
    ['il ragazzo', 'парень'], ['la ragazza', 'девушка'], ['l’amico', 'друг'], ['l’amica', 'подруга'], ['lo studente', 'студент'],
    ['la studentessa', 'студентка'], ['il libro', 'книга'], ['la finestra', 'окно'], ['la porta', 'дверь'], ['il treno', 'поезд'],
    ['la notte', 'ночь'], ['il giornale', 'газета'], ['la lezione', 'урок'], ['la lettera', 'письмо'], ['la borsa', 'сумка'],
    ['alto', 'высокий'], ['basso', 'низкий'], ['bello', 'красивый'], ['nuovo', 'новый'], ['piccolo', 'маленький'],
    ['grande', 'большой'], ['rosso', 'красный'], ['aperto', 'открытый'], ['difficile', 'трудный'],
  ],
}

const essere: ItLesson = {
  id: 'intro-3',
  title: 'Ciao, io sono Alice',
  ru: 'Глагол essere, местоимения, национальности, числа 1–10',
  book: 'Una grammatica per tutti: «Il presente indicativo: essere e avere»',
  theory: [
    { h: 'Глагол essere — «быть»' },
    { table: [['io', 'sono', 'я'], ['tu', 'sei', 'ты'], ['lui / lei', 'è', 'он / она'], ['noi', 'siamo', 'мы'], ['voi', 'siete', 'вы'], ['loro', 'sono', 'они']], head: false },
    { p: 'Местоимение обычно **не говорят** — форма глагола и так всё показывает: «**Sono** russa» = «Я русская».' },
    { tip: '**è** (есть) с ударением — глагол, **e** без ударения — союз «и»: «Marco **è** alto **e** simpatico».' },
    { h: 'Отрицание и вопрос' },
    { p: 'Отрицание — **non** перед глаголом. Вопрос — та же фраза, только с вопросительной интонацией.' },
    { ex: [['Non sono italiana.', 'Я не итальянка.'], ['Sei spagnolo?', 'Ты испанец?'], ['No, sono tedesco.', 'Нет, я немец.']] },
    { h: 'Национальности' },
    { table: [['-o / -a', '-e (м. и ж.)'], ['italiano / italiana', 'francese'], ['russo / russa', 'inglese'], ['ucraino / ucraina', 'cinese'], ['spagnolo / spagnola', 'giapponese'], ['tedesco / tedesca', 'portoghese'], ['americano / americana', 'canadese']] },
    { h: 'Приветствия' },
    { ex: [['Ciao!', 'Привет / пока (на «ты»)'], ['Buongiorno!', 'Добрый день (до вечера)'], ['Buonasera!', 'Добрый вечер'], ['Arrivederci!', 'До свидания'], ['Piacere!', 'Очень приятно']] },
    { h: 'Числа 1–10' },
    { p: 'uno, due, tre, quattro, cinque, sei, sette, otto, nove, dieci.' },
  ],
  exercises: [
    fill('Io ___ Giulia, piacere!', 'sono'),
    fill('Tu ___ argentino?', 'sei'),
    fill('Maria ___ alta.', 'è'),
    fill('Noi ___ studenti.', 'siamo'),
    fill('Voi ___ italiani?', 'siete'),
    fill('Le finestre ___ aperte.', 'sono'),
    match('io = sono | tu = sei | lei = è | noi = siamo | voi = siete'),
    choice('Anna è di Madrid. Lei è…', '*spagnola / spagnolo / spagnole'),
    choice('Peter e Mark sono di Berlino. Sono…', '*tedeschi / tedesche / tedesco', 'tedesco → tedeschi: h сохраняет звук «к».'),
    choice('Yuki è di Tokyo. È…', '*giapponese / giapponesa / giapponesi'),
    order('Io | non | sono | italiana'),
    order('Di | dove | sei | ?'),
    dialogue('Matteo: Ciao, io (sono) Matteo. >> Jane: Piacere, Matteo! Io sono Jane. >> Matteo: Tu (sei) americana? >> Jane: No, sono inglese.'),
    match('tre = 3 | sette = 7 | nove = 9 | quattro = 4 | dieci = 10'),
    listen('Piacere, sono Anna.'),
  ],
  words: [
    ['io', 'я'], ['tu', 'ты'], ['lui', 'он'], ['lei', 'она'], ['noi', 'мы'], ['voi', 'вы'], ['loro', 'они'],
    ['buongiorno', 'добрый день'], ['buonasera', 'добрый вечер'], ['arrivederci', 'до свидания'], ['piacere', 'приятно познакомиться'],
    ['italiano', 'итальянский / итальянец'], ['russo', 'русский'], ['ucraino', 'украинский / украинец'], ['tedesco', 'немецкий / немец'],
    ['spagnolo', 'испанский / испанец'], ['francese', 'французский / француз'], ['inglese', 'английский / англичанин'],
    ['uno', 'один'], ['due', 'два'], ['tre', 'три'], ['quattro', 'четыре'], ['cinque', 'пять'], ['sei', 'шесть'],
    ['sette', 'семь'], ['otto', 'восемь'], ['nove', 'девять'], ['dieci', 'десять'],
  ],
}

const articolo: ItLesson = {
  id: 'intro-4',
  title: 'Il ragazzo o la ragazza?',
  ru: 'Определённый артикль: il, lo, l’, la, i, gli, le',
  book: 'Una grammatica per tutti: «Articolo determinativo e indeterminativo»',
  theory: [
    { p: 'Артикль стоит перед существительным и показывает его род и число. Какой именно — зависит от **первой буквы** слова.' },
    { table: [
      ['', 'единственное', 'множественное', 'когда'],
      ['мужской', 'il', 'i', 'перед обычной согласной: il libro → i libri'],
      ['мужской', 'lo', 'gli', 'перед s + согласная, z, ps, gn, y: lo studente → gli studenti'],
      ['мужской', 'l’', 'gli', 'перед гласной: l’amico → gli amici'],
      ['женский', 'la', 'le', 'перед согласной: la casa → le case'],
      ['женский', 'l’', 'le', 'перед гласной: l’amica → le amiche'],
    ] },
    { tip: 'Почему lo и l’? Итальянцы не любят три согласные подряд (il studente) и две гласные подряд (la amica) — так произносить удобнее.' },
    { ex: [['lo zio → gli zii', 'дядя'], ['lo zaino → gli zaini', 'рюкзак'], ['lo psicologo → gli psicologi', 'психолог'], ['lo yogurt → gli yogurt', 'йогурт'], ['l’albero → gli alberi', 'дерево'], ['l’isola → le isole', 'остров']] },
    { h: 'Когда артикль не нужен' },
    { p: 'Перед именами и названиями городов: «**Maria** è di **Roma**». В выражениях вроде «ho fame» (я голодна). Отвечая, кем работает человек: «È avvocato».' },
  ],
  exercises: [
    choice('___ libro', '*il / lo / la'),
    choice('___ studente', '*lo / il / l’', 's + согласная → lo.'),
    choice('___ amico', '*l’ / lo / il', 'Гласная → l’.'),
    choice('___ zio', '*lo / il / la', 'z → lo.'),
    choice('___ casa', '*la / il / le'),
    choice('___ isola', '*l’ / la / lo', 'Женский род перед гласной → l’.'),
    choice('___ stivale', '*lo / il / la'),
    choice('___ spaghetti', '*gli / i / le', 'lo → gli во множественном числе.'),
    fill('il ristorante → ___ ristoranti', 'i'),
    fill('lo zaino → ___ zaini', 'gli'),
    fill('l’aereo → ___ aerei', 'gli', 'Мужской род: l’ → gli.'),
    fill('l’opera → ___ opere', 'le', 'Женский род: l’ → le.'),
    fill('la notte → ___ notti', 'le'),
    fill('___ zii di Nicola vivono in Francia.', 'gli | Gli'),
    tf('Правильно: «la Maria è simpatica».', false, 'Перед именами артикль не ставим: Maria è simpatica.'),
  ],
  words: [
    ['lo zio', 'дядя'], ['la zia', 'тётя'], ['lo zaino', 'рюкзак'], ['lo stivale', 'сапог'], ['lo sport', 'спорт'],
    ['l’albero', 'дерево'], ['l’isola', 'остров'], ['l’aereo', 'самолёт'], ['l’uscita', 'выход'], ['il gatto', 'кот'],
    ['il cane', 'собака'], ['la macchina', 'машина'], ['il vestito', 'платье, костюм'], ['il ristorante', 'ресторан'],
    ['l’arte', 'искусство'], ['l’immagine', 'изображение'], ['il museo', 'музей'], ['l’opera', 'опера, произведение'],
  ],
}

const avere: ItLesson = {
  id: 'intro-5',
  title: 'Chi è?',
  ru: 'Глагол avere, chiamarsi, возраст, числа 11–30',
  book: 'Una grammatica per tutti: «Il presente indicativo: essere e avere»',
  theory: [
    { h: 'Глагол avere — «иметь»' },
    { table: [['io', 'ho', 'у меня есть'], ['tu', 'hai', ''], ['lui / lei', 'ha', ''], ['noi', 'abbiamo', ''], ['voi', 'avete', ''], ['loro', 'hanno', '']], head: false },
    { tip: 'H не читается: ho = «о», hai = «аи», hanno = «анно». Она отличает ho (имею) от o (или), ha (имеет) от a (в, к).' },
    { h: 'Возраст — через avere!' },
    { p: 'По-итальянски возраст не «есть», а «имеется»: **Ho 25 anni** — мне 25 лет. Вопрос: **Quanti anni hai?**' },
    { p: 'С avere говорят и о состоянии: **ho fame** (я голодна), **ho sete** (хочу пить), **ho sonno** (хочу спать), **ho freddo / caldo** (мне холодно / жарко).' },
    { h: 'Как тебя зовут — chiamarsi' },
    { table: [['io', 'mi chiamo'], ['tu', 'ti chiami'], ['lui / lei', 'si chiama']], head: false },
    { ex: [['Come ti chiami?', 'Как тебя зовут?'], ['Mi chiamo Anna.', 'Меня зовут Анна.'], ['Come si chiama?', 'Как Вас зовут? (вежливо)']] },
    { h: 'Числа 11–30' },
    { p: 'undici, dodici, tredici, quattordici, quindici, sedici, diciassette, diciotto, diciannove, **venti**.' },
    { p: 'Дальше просто: venti + число. Но перед uno и otto последняя гласная выпадает: **ventuno, ventotto**. Остальные: ventidue, ventitré, ventiquattro… **trenta**.' },
  ],
  exercises: [
    fill('Io ___ due fratelli.', 'ho'),
    fill('Tu ___ le chiavi?', 'hai'),
    fill('Francesco ___ una macchina nuova.', 'ha'),
    fill('Noi ___ un problema.', 'abbiamo'),
    fill('___ voi il giornale?', 'Avete | avete'),
    fill('Gli zii ___ un gatto.', 'hanno'),
    choice('Мне 20 лет:', '*Ho 20 anni. / Sono 20 anni. / Ho 20 anno.', 'Возраст — с avere, anni во множественном числе.'),
    choice('Я голодна:', '*Ho fame. / Sono fame. / Ho la fame.'),
    fill('Io mi ___ Andrea.', 'chiamo'),
    fill('Tu come ti ___?', 'chiami'),
    fill('Lei si ___ Lia.', 'chiama'),
    match('undici = 11 | quindici = 15 | diciotto = 18 | ventuno = 21 | ventotto = 28'),
    dialogue('Jane: Quanti anni (hai), Matteo? >> Matteo: Ho 27 (anni). E tu? >> Jane: Io ho 24 anni.'),
    order('Come | si | chiama | ?'),
    listen('Ho ventitré anni.'),
  ],
  words: [
    ['il fratello', 'брат'], ['la sorella', 'сестра'], ['l’anno', 'год'], ['la fame', 'голод'], ['la sete', 'жажда'],
    ['il sonno', 'сон (хочу спать)'], ['freddo', 'холодный'], ['caldo', 'горячий, жаркий'], ['il nome', 'имя'],
    ['il cognome', 'фамилия'], ['l’età', 'возраст'], ['undici', 'одиннадцать'], ['dodici', 'двенадцать'], ['quindici', 'пятнадцать'],
    ['venti', 'двадцать'], ['ventuno', 'двадцать один'], ['trenta', 'тридцать'], ['chi', 'кто'], ['come', 'как'], ['quanti', 'сколько'],
  ],
}

const introTest: ItLesson = {
  id: 'intro-test',
  title: 'Test finale',
  ru: 'Итоговый тест вводного урока',
  theory: [{ p: 'Проверь себя по всему вводному уроку: essere, avere, артикли, род и число.' }],
  exercises: [
    fill('Paolo ___ italiano.', 'è'),
    fill('Paolo ___ 22 anni.', 'ha'),
    fill('Ana e Dolores ___ spagnole.', 'sono'),
    fill('Noi ___ molti amici.', 'abbiamo'),
    choice('___ stivale', '*lo / il / la'),
    choice('___ aereo', '*l’ / il / lo'),
    choice('___ italiani', '*gli / i / l’'),
    choice('aereo → ?', '*gli aerei / le aree / l’aerei'),
    choice('città → ?', '*le città / i città / le citté'),
    choice('problema → ?', '*i problemi / i problema / le probleme'),
    choice('zio → ?', '*gli zii / le zie / gli zia'),
    fill('Le ragazze sono ___. (americano)', 'americane'),
    choice('Как читается «chiesa»?', '*кьеза / чеза / хьеза'),
    choice('Quanti anni hai?', '*Ho diciannove anni. / Sono diciannove. / Mi chiamo diciannove.'),
    order('Mi | chiamo | Anna | e | sono | ucraina'),
  ],
  words: [],
}

/* ============================================================
   Unità 1 — Un nuovo inizio
   ============================================================ */

const u1Presente: ItLesson = {
  id: 'u1-1',
  title: 'Sono molto contenta!',
  ru: 'Настоящее время: глаголы на -are, -ere, -ire',
  book: 'Una grammatica per tutti: «Il presente indicativo: verbi regolari»',
  theory: [
    { p: 'Все итальянские глаголы делятся на три группы по окончанию инфинитива: **-are** (parlare), **-ere** (leggere), **-ire** (dormire). Чтобы спрягать, отрезаем окончание и добавляем новое.' },
    { table: [
      ['', 'parl-are', 'legg-ere', 'dorm-ire'],
      ['io', 'parlo', 'leggo', 'dormo'],
      ['tu', 'parli', 'leggi', 'dormi'],
      ['lui / lei', 'parla', 'legge', 'dorme'],
      ['noi', 'parliamo', 'leggiamo', 'dormiamo'],
      ['voi', 'parlate', 'leggete', 'dormite'],
      ['loro', 'parlano', 'leggono', 'dormono'],
    ] },
    { tip: 'Общее у всех трёх групп: **io -o, tu -i, noi -iamo**. Отличаются только lui/lei, voi и loro — там видна гласная группы: parl**a**te, legg**e**te, dorm**i**te.' },
    { p: 'В форме **loro** ударение падает на тот же слог, что и в io: **par**lo → **par**lano, **leg**go → **leg**gono (а не parlAno!).' },
    { h: 'Глаголы на -ire с -isc-' },
    { p: 'Многие глаголы на -ire (finire, capire, preferire, pulire, spedire, costruire) добавляют **-isc-** во всех формах, кроме noi и voi.' },
    { table: [
      ['', 'fin-ire'],
      ['io', 'fin**isc**o'],
      ['tu', 'fin**isc**i'],
      ['lui / lei', 'fin**isc**e'],
      ['noi', 'finiamo'],
      ['voi', 'finite'],
      ['loro', 'fin**isc**ono'],
    ] },
    { tip: 'Чтение: fini**sco** = «финиско», fini**sci** = «финиши». Правило sc + i/e = «ш» работает и здесь.' },
    { h: 'Особенности написания' },
    { ex: [['cercare → cerchi, cerchiamo', 'h сохраняет звук «к»'], ['pagare → paghi, paghiamo', 'h сохраняет звук «г»'], ['mangiare → mangi, mangiamo', 'не пишем две i подряд'], ['studiare → studi, studiamo', '']] },
    { tip: 'Все эти формы можно отработать во вкладке «Спряжения» → группы -are, -ere, -ire и -isc-.' },
  ],
  exercises: [
    fill('Maria, cosa guard___? (tu)', 'i', 'tu → -i: guardi.'),
    fill('Dove abiti? — ___ a Milano. (abitare, io)', 'Abito | abito'),
    fill('Marco ___ tre lingue! (parlare)', 'parla'),
    fill('La lezione ___ alle 11. (finire)', 'finisce', 'finire — глагол с -isc-: finisce.'),
    fill('Francesco e io ___ il treno. (prendere)', 'prendiamo'),
    fill('Ragazzi, ___ le finestre, per favore? (aprire)', 'aprite'),
    fill('Loro ___ ogni giorno dalle 9 alle 18. (lavorare)', 'lavorano'),
    fill('Noi parliamo lo spagnolo e ___ un po’ l’italiano. (capire)', 'capiamo', 'В форме noi -isc- нет: capiamo.'),
    fill('Tu ___ molto bene in italiano! (scrivere)', 'scrivi'),
    choice('Roberto ___ una nuova casa.', '*costruisce / costruite / costruisco'),
    choice('Io ___ il bagno e tu pulisci la cucina.', '*pulisco / pulisci / pulisce'),
    choice('Brigitte e Laura ___ molto bene l’italiano.', '*capiscono / capite / capisce'),
    choice('Laura, ___ una pizza o un panino?', '*preferisci / preferiamo / preferisce'),
    fill('Tu ___ un lavoro? (cercare)', 'cerchi', 'cercare: перед i пишем h — cerchi.'),
    order('Lia | prende | il | treno | per | Milano'),
    listen('A che ora parti domani?'),
  ],
  words: [
    ['parlare', 'говорить'], ['abitare', 'жить (где-то)'], ['lavorare', 'работать'], ['guardare', 'смотреть'], ['ascoltare', 'слушать'],
    ['cucinare', 'готовить'], ['telefonare', 'звонить'], ['leggere', 'читать'], ['scrivere', 'писать'], ['prendere', 'брать'],
    ['vivere', 'жить'], ['rispondere', 'отвечать'], ['dormire', 'спать'], ['partire', 'уезжать'], ['aprire', 'открывать'],
    ['finire', 'заканчивать'], ['capire', 'понимать'], ['preferire', 'предпочитать'], ['pulire', 'убирать'], ['la lingua', 'язык'],
    ['il film', 'фильм'], ['la musica', 'музыка'], ['ogni giorno', 'каждый день'], ['la mattina', 'утро, утром'], ['la sera', 'вечер, вечером'],
  ],
}

const u1Articolo: ItLesson = {
  id: 'u1-2',
  title: 'Una pizza con i colleghi',
  ru: 'Неопределённый артикль un, uno, una, un’ и прилагательные на -e',
  book: 'Una grammatica per tutti: «Articolo determinativo e indeterminativo», «Aggettivi»',
  theory: [
    { p: 'Неопределённый артикль — это «один, какой-то». Его выбирают по тем же правилам, что и il / lo.' },
    { table: [
      ['', 'артикль', 'когда', 'пример'],
      ['мужской', 'un', 'перед согласной и гласной', 'un libro, un amico'],
      ['мужской', 'uno', 'перед s + согласная, z, ps, gn, y', 'uno studente, uno zaino'],
      ['женский', 'una', 'перед согласной', 'una casa, una ragazza'],
      ['женский', 'un’', 'перед гласной', 'un’amica, un’isola'],
    ] },
    { tip: 'Апостроф только в женском роде: **un’amica** (подруга), но **un amico** (друг) — без апострофа. Так на письме видно, о ком речь.' },
    { p: 'Сравни с определённым артиклем: **il** libro → **un** libro, **lo** studente → **uno** studente, **la** casa → **una** casa, **l’**amica → **un’**amica.' },
    { h: 'Прилагательные на -e' },
    { p: 'Прилагательные на **-e** одинаковы для мужского и женского рода, во множественном числе -e → **-i**.' },
    { ex: [['un ragazzo gentile', 'вежливый парень'], ['una ragazza gentile', 'вежливая девушка'], ['ragazzi e ragazze gentili', 'вежливые парни и девушки'], ['un libro interessante', 'интересная книга'], ['una lezione difficile', 'трудный урок']] },
    { tip: 'Если в группе есть хотя бы одно слово мужского рода, прилагательное идёт в мужском роде: **Marco e Anna sono simpatici**.' },
  ],
  exercises: [
    choice('___ amico italiano', '*un / uno / un’'),
    choice('___ ragazza francese', '*una / un / un’'),
    choice('___ sport interessante', '*uno / un / una', 's + согласная → uno.'),
    choice('___ problema importante', '*un / una / uno', 'Problema — мужской род: un problema.'),
    choice('___ amica gentile', '*un’ / un / una', 'Женский род перед гласной → un’.'),
    choice('___ zio simpatico', '*uno / un / una'),
    choice('___ finestra aperta', '*una / un / un’'),
    fill('Io sono Joseph, ___ studente di italiano.', 'uno'),
    fill('Nella scuola c’è anche ___ bar.', 'un'),
    fill('Abbiamo ___ insegnante molto simpatica.', 'un’', 'Insegnante здесь женского рода (simpatica) → un’.'),
    fill('È un libro ___. (interessante)', 'interessante'),
    fill('Le lezioni sono ___. (difficile)', 'difficili'),
    fill('Marco e Anna sono ___. (gentile)', 'gentili'),
    choice('È un libro ___, ma molto interessante.', '*difficile / difficili / difficoltà'),
    tf('«Un amica» написано правильно.', false, 'Женский род перед гласной: un’amica — с апострофом.'),
  ],
  words: [
    ['il collega', 'коллега (м.)'], ['la collega', 'коллега (ж.)'], ['l’insegnante', 'преподаватель'], ['il lavoro', 'работа'], ['l’ufficio', 'офис'],
    ['il panino', 'бутерброд'], ['la pizza', 'пицца'], ['il cappuccino', 'капучино'], ['il bar', 'бар, кафе'], ['la classe', 'класс'],
    ['gentile', 'вежливый, любезный'], ['interessante', 'интересный'], ['importante', 'важный'], ['intelligente', 'умный'],
    ['facile', 'лёгкий'], ['felice', 'счастливый'], ['contento', 'довольный'], ['simpatico', 'приятный, милый'],
  ],
}

const u1DiDove: ItLesson = {
  id: 'u1-3',
  title: 'Di dove sei?',
  ru: 'Знакомство: вопросы и предлоги a, in, di, da, per',
  theory: [
    { h: 'Главные вопросы' },
    { table: [
      ['вопрос', 'перевод', 'ответ'],
      ['Come ti chiami?', 'Как тебя зовут?', 'Mi chiamo Anna.'],
      ['Di dove sei?', 'Откуда ты?', 'Sono di Kyiv.'],
      ['Dove abiti?', 'Где ты живёшь?', 'Abito a Milano, in via Roma.'],
      ['Quanti anni hai?', 'Сколько тебе лет?', 'Ho vent’anni.'],
      ['Che cosa / Cosa fai?', 'Что ты делаешь? / Чем занимаешься?', 'Studio l’italiano.'],
      ['Da quanto tempo studi l’italiano?', 'Как долго ты учишь итальянский?', 'Da un mese.'],
      ['Perché sei in Italia?', 'Почему ты в Италии?', 'Per imparare la lingua.'],
    ] },
    { h: 'Маленькие предлоги' },
    { table: [
      ['предлог', 'когда', 'пример'],
      ['di', 'откуда человек (город)', 'Sono **di** Roma.'],
      ['a', 'город, где живёшь или куда едешь', 'Abito **a** Firenze.'],
      ['in', 'страна, улица, площадь', 'Vivo **in** Italia, **in** via Rocchi.'],
      ['da', 'с какого времени (до сих пор)', 'Studio l’italiano **da** un anno.'],
      ['per', 'зачем, для чего', 'Sono qui **per** studiare.'],
    ] },
    { tip: '**Da** + время = «уже … и до сих пор»: «Vivo a Roma da tre anni» — я живу в Риме три года (и сейчас тоже). Глагол при этом в настоящем времени!' },
  ],
  exercises: [
    fill('Ciao, ___ ti chiami?', 'come'),
    fill('Di ___ sei?', 'dove'),
    fill('___ anni hai?', 'Quanti | quanti'),
    fill('Sono spagnola, ___ Madrid.', 'di'),
    fill('Sono ___ Italia da pochi giorni.', 'in'),
    fill('Abito ___ Perugia.', 'a'),
    fill('Abito a Perugia, ___ via Rocchi.', 'in'),
    fill('Sono qui ___ imparare l’italiano.', 'per'),
    fill('Studio l’italiano ___ un mese.', 'da', 'Da + время: «уже месяц».'),
    choice('— ___? — Sono di Napoli, ma abito a Roma.', '*Di dove sei / Dove abiti / Come stai'),
    choice('— ___? — Ho vent’anni.', '*Quanti anni hai / Come ti chiami / Che cosa fai'),
    choice('— ___? — Abito in Italia, a Perugia.', '*Dove abiti / Di dove sei / Perché sei qui'),
    order('Da | quanto | tempo | studi | l’italiano | ?'),
    dialogue('Luca: Ciao, sei nuova? >> Anna: Sì, sono Anna. Sono (di) Kyiv. >> Luca: E dove abiti? >> Anna: Abito (a) Bologna, in centro.'),
    listen('Di dove sei?'),
  ],
  words: [
    ['dove', 'где'], ['di dove', 'откуда'], ['perché', 'почему; потому что'], ['che cosa', 'что'], ['quando', 'когда'],
    ['il tempo', 'время; погода'], ['il mese', 'месяц'], ['la via', 'улица'], ['la piazza', 'площадь'], ['il centro', 'центр'],
    ['la città', 'город'], ['il paese', 'страна; деревня'], ['straniero', 'иностранный, иностранец'], ['imparare', 'учить, изучать'],
    ['studiare', 'учиться'], ['l’università', 'университет'], ['il compagno', 'товарищ, одноклассник'], ['insieme', 'вместе'],
  ],
}

const u1Lei: ItLesson = {
  id: 'u1-4',
  title: 'Ciao Maria! Buongiorno, signora!',
  ru: 'Как дела? Обращение на «ты» и на «Вы» (Lei)',
  book: 'Una grammatica per tutti: «Il presente indicativo» (forma di cortesia)',
  theory: [
    { h: 'Как дела?' },
    { table: [
      ['на «ты»', 'на «Вы»'],
      ['Ciao! Come stai?', 'Buongiorno! Come sta?'],
      ['E tu?', 'E Lei?'],
      ['Scusa!', 'Scusi!'],
    ] },
    { ex: [['Benissimo!', 'Отлично!'], ['Bene, grazie.', 'Хорошо, спасибо.'], ['Abbastanza bene.', 'Довольно хорошо.'], ['Non c’è male.', 'Неплохо.'], ['Così così.', 'Так себе.'], ['Male.', 'Плохо.']] },
    { h: 'Вежливое «Вы» — Lei' },
    { p: 'Итальянцы на «Вы» обращаются через **Lei** (с большой буквы) — то есть как будто говорят «она». Глагол стоит в форме **3-го лица единственного числа**, как для lui/lei.' },
    { table: [
      ['tu (ты)', 'Lei (Вы)'],
      ['Come ti chiami?', 'Come si chiama?'],
      ['Di dove sei?', 'Di dov’è?'],
      ['Dove abiti?', 'Dove abita?'],
      ['Parli italiano?', 'Parla italiano?'],
      ['Hai tempo?', 'Ha tempo?'],
    ] },
    { tip: 'Lei — одинаково и для мужчины, и для женщины: «Signor Rossi, **Lei** è italiano?», «Signora, **Lei** è italiana?».' },
    { p: 'Обращение: **signore** (господин) перед фамилией теряет -e: **signor Rossi**. Женщине — **signora**, молодой девушке иногда **signorina**. Преподавателю — **professore / professoressa**.' },
  ],
  exercises: [
    choice('— Buongiorno, signora Letta! ___? — Bene, grazie!', '*Come sta / Come stai / Come ti chiami'),
    choice('— Ciao Luca, come stai? — ___', '*Non c’è male, e tu? / Piacere! / Arrivederci!'),
    choice('— Io sono Stefano, piacere. — ___ Io sono Valeria.', '*Piacere! / Ci vediamo! / Scusi!'),
    fill('Signora, a che ora ___ l’autobus? (prendere, Lei)', 'prende', 'Lei → 3-е лицо: prende.'),
    fill('Signor Casseri, Lei ___ straniero? (essere)', 'è'),
    fill('Professore, come si ___? (chiamarsi)', 'chiama'),
    fill('Scusi, ___ italiano? (parlare, Lei)', 'parla'),
    match('Come ti chiami? = Come si chiama? | Di dove sei? = Di dov’è? | Dove abiti? = Dove abita? | Scusa! = Scusi! | E tu? = E Lei?'),
    fill('Ciao, come ti chiami? → Buongiorno, come ___ chiama?', 'si'),
    fill('Gloria, dove abiti? → Signora, dove ___?', 'abita'),
    fill('Sei straniera, vero? → ___ straniera, vero?', 'È | è'),
    tf('В вежливой форме глагол стоит в форме «voi».', false, 'Нет, в форме 3-го лица единственного числа: Lei parla.'),
    dialogue('Prof. Neri: Buongiorno! Lei come si (chiama)? >> Anna: Mi chiamo Anna Petrova. >> Prof. Neri: Di dov’(è)? >> Anna: Sono ucraina, di Kyiv.'),
    listen('Buongiorno, come sta?'),
  ],
  words: [
    ['come stai?', 'как дела? (ты)'], ['come sta?', 'как дела? (Вы)'], ['benissimo', 'отлично'], ['bene', 'хорошо'], ['abbastanza', 'довольно, достаточно'],
    ['così così', 'так себе'], ['male', 'плохо'], ['scusa / scusi', 'извини / извините'], ['il signore', 'господин'], ['la signora', 'госпожа'],
    ['il professore', 'преподаватель (м.)'], ['la professoressa', 'преподавательница'], ['a domani', 'до завтра'], ['a presto', 'до скорого'],
    ['ci vediamo', 'увидимся'], ['buona giornata', 'хорошего дня'], ['vero?', 'правда?'],
  ],
}

const u1Come: ItLesson = {
  id: 'u1-5',
  title: 'Com’è?',
  ru: 'Описание внешности и характера',
  theory: [
    { p: 'Внешность и характер описываем через **essere** (какой человек) и **avere** (что у него есть: волосы, глаза).' },
    { ex: [['Marco è alto e magro.', 'Марко высокий и худой.'], ['Chiara ha i capelli lunghi e biondi.', 'У Кьяры длинные светлые волосы.'], ['Ha gli occhi azzurri.', 'У неё голубые глаза.'], ['È simpatica e allegra.', 'Она милая и весёлая.']] },
    { h: 'Внешность' },
    { table: [
      ['', 'слова'],
      ['рост, фигура', 'alto ↔ basso, magro ↔ grasso / robusto'],
      ['возраст', 'giovane ↔ anziano'],
      ['волосы (i capelli)', 'biondi, castani, neri, rossi, lunghi, corti, ricci, lisci'],
      ['глаза (gli occhi)', 'azzurri, verdi, castani, neri'],
      ['вообще', 'bello ↔ brutto, carino (симпатичный)'],
    ] },
    { tip: '**Capelli** и **occhi** — множественное число, поэтому прилагательные тоже: i capelli **neri**, gli occhi **verdi**.' },
    { h: 'Характер' },
    { table: [
      ['', ''],
      ['simpatico', 'antipatico'],
      ['allegro', 'triste'],
      ['gentile', 'scortese'],
      ['tranquillo', 'nervoso'],
      ['timido', 'socievole'],
      ['intelligente', 'stupido'],
    ], head: false },
    { tip: 'Ловушка: **simpatico → simpatici** (звук меняется на «ч»), но **simpatica → simpatiche** (сохраняется «к»). Так же antipatico → antipatici.' },
  ],
  exercises: [
    choice('Lucia ha 20 anni: è…', '*giovane / anziana / vecchia'),
    choice('Roberto Benigni fa ridere tutti: è molto…', '*simpatico / antipatico / triste'),
    choice('Chiara ___ i capelli rossi.', '*ha / è / sono', 'Волосы «имеются» — avere.'),
    fill('Marco ___ alto e magro. (essere)', 'è'),
    fill('Valeria ha i capelli ___. (lungo)', 'lunghi', 'capelli — мн. ч., м. р.: lunghi (h сохраняет «г»).'),
    fill('Anna ha gli occhi ___. (verde)', 'verdi'),
    fill('Paolo e Luca sono ___. (simpatico)', 'simpatici'),
    fill('Rita e Sara sono ___. (simpatico)', 'simpatiche'),
    fill('Rita non è triste, è ___.', 'allegra'),
    fill('Mario non è alto, è ___.', 'basso'),
    match('alto = basso | giovane = anziano | allegro = triste | simpatico = antipatico | lungo = corto'),
    order('Mia | sorella | ha | gli | occhi | azzurri'),
    tf('«Ho i capelli biondo» — правильно.', false, 'Capelli — множественное число: ho i capelli biondi.'),
    listen('È alta, bionda e molto simpatica.'),
  ],
  words: [
    ['i capelli', 'волосы'], ['gli occhi', 'глаза'], ['il viso', 'лицо'], ['il naso', 'нос'], ['la bocca', 'рот'],
    ['biondo', 'светлый (о волосах)'], ['castano', 'каштановый'], ['nero', 'чёрный'], ['azzurro', 'голубой'], ['verde', 'зелёный'],
    ['lungo', 'длинный'], ['corto', 'короткий'], ['riccio', 'кудрявый'], ['magro', 'худой'], ['grasso', 'толстый'],
    ['giovane', 'молодой'], ['anziano', 'пожилой'], ['allegro', 'весёлый'], ['triste', 'грустный'], ['antipatico', 'неприятный'],
    ['timido', 'застенчивый'], ['tranquillo', 'спокойный'], ['brutto', 'некрасивый'], ['carino', 'симпатичный, милый'],
  ],
}

const u1Test: ItLesson = {
  id: 'u1-test',
  title: 'Test finale',
  ru: 'Итоговый тест урока 1',
  theory: [{ p: 'Проверь себя: глаголы в настоящем времени, артикли, вопросы, Lei, описание человека.' }],
  exercises: [
    choice('Tommy è ___ cane molto simpatico.', '*un / uno / una'),
    choice('Vive a Pisa, in ___ casa con un grande giardino.', '*una / un / la'),
    choice('Signora, ___ un caffè o un cappuccino?', '*prende / prendi / prendo'),
    choice('Gli amici di Luana ___ stasera.', '*partono / partite / partiamo'),
    choice('Giorgio e Riccardo non parlano bene l’inglese, però ___ tutto.', '*capiscono / capite / capisce'),
    choice('Io ___ questo lavoro e parto per le vacanze.', '*finisco / finisci / finite'),
    choice('Marco non ___ la casa il sabato perché lavora.', '*pulisce / pulisci / puliamo'),
    fill('Le farmacie ___ alle sette. (chiudere)', 'chiudono'),
    fill('Voi ___ al ristorante ogni giorno? (mangiare)', 'mangiate'),
    fill('Signor Rossi, di dov’___?', 'è'),
    fill('Abito a Roma, ___ centro.', 'in'),
    fill('Le ragazze sono ___. (intelligente)', 'intelligenti'),
    fill('Luca ha gli occhi ___. (azzurro)', 'azzurri'),
    order('Vivo | in | Italia | da | un | anno'),
    choice('— Buongiorno, professore! — Buongiorno, Lorenzo, ___?', '*come stai / complimenti / scusi'),
  ],
  words: [],
}

/* ============================================================
   Unità 2 — Tempo libero
   ============================================================ */

const u2Irregolari: ItLesson = {
  id: 'u2-1',
  title: 'Cosa fai nel tempo libero?',
  ru: 'Неправильные глаголы: andare, venire, fare, uscire и другие',
  book: 'Una grammatica per tutti: «Il presente indicativo: verbi irregolari»',
  theory: [
    { p: 'Самые нужные глаголы как раз неправильные — их формы учим наизусть. Хорошая новость: формы **noi** и **voi** почти всегда правильные (andiamo, andate; veniamo, venite).' },
    { table: [
      ['', 'andare', 'venire', 'fare', 'uscire'],
      ['io', 'vado', 'vengo', 'faccio', 'esco'],
      ['tu', 'vai', 'vieni', 'fai', 'esci'],
      ['lui / lei', 'va', 'viene', 'fa', 'esce'],
      ['noi', 'andiamo', 'veniamo', 'facciamo', 'usciamo'],
      ['voi', 'andate', 'venite', 'fate', 'uscite'],
      ['loro', 'vanno', 'vengono', 'fanno', 'escono'],
    ] },
    { table: [
      ['', 'stare', 'dare', 'sapere', 'bere', 'dire'],
      ['io', 'sto', 'do', 'so', 'bevo', 'dico'],
      ['tu', 'stai', 'dai', 'sai', 'bevi', 'dici'],
      ['lui / lei', 'sta', 'dà', 'sa', 'beve', 'dice'],
      ['noi', 'stiamo', 'diamo', 'sappiamo', 'beviamo', 'diciamo'],
      ['voi', 'state', 'date', 'sapete', 'bevete', 'dite'],
      ['loro', 'stanno', 'danno', 'sanno', 'bevono', 'dicono'],
    ] },
    { tip: 'Ещё три с одинаковой схемой «-go»: rimanere → **rimango**, rimani…, rimangono; scegliere → **scelgo**, scegli…, scelgono; salire → **salgo**… salgono. Все они есть в тренажёре «Спряжения» → «неправильные».' },
    { h: 'andare или venire?' },
    { p: '**andare** — идти/ехать туда, где нет собеседника. **venire** — к собеседнику или вместе с ним: «**Vieni** con noi al cinema?» — «Пойдёшь с нами в кино?», «Sì, **vengo**!».' },
    { h: 'Свободное время' },
    { ex: [['fare sport, fare una passeggiata', 'заниматься спортом, гулять'], ['giocare a calcio / a tennis / a carte', 'играть в футбол / теннис / карты'], ['andare al cinema, a teatro, in palestra', 'ходить в кино, в театр, в спортзал'], ['uscire con gli amici', 'гулять с друзьями'], ['suonare la chitarra', 'играть на гитаре'], ['stare a casa', 'сидеть дома']] },
    { tip: '«Играть» во что-то — **giocare a**, на инструменте — **suonare**: gioco a tennis, suono il pianoforte.' },
  ],
  exercises: [
    fill('Antonio e Sergio ___ in palestra due volte alla settimana. (andare)', 'vanno'),
    fill('Domani Maria e Bruno ___ a casa mia. (venire)', 'vengono'),
    fill('Domani sera cosa ___, andiamo al cinema? (fare, noi)', 'facciamo'),
    fill('Giorgia, ___ con noi al bar? (venire)', 'vieni'),
    fill('I ragazzi ___ stasera? (uscire)', 'escono'),
    fill('Voi ___ a che ora parte il treno? (sapere)', 'sapete'),
    fill('Ciao, Mario, come ___? (stare)', 'stai'),
    fill('Se io ___ il caffè la sera, poi non dormo. (bere)', 'bevo'),
    fill('Io la sera esco poco, spesso ___ a casa. (rimanere)', 'rimango'),
    fill('L’insegnante ___ gli esercizi per casa. (dare)', 'dà', 'dà с ударением — глагол «даёт»; da без ударения — предлог.'),
    fill('Irene e Vincenzo ___ che stanno bene. (dire)', 'dicono'),
    choice('Quando Luigi va al cinema, ___ film italiani.', '*sceglie / scegle / sceglia'),
    choice('Il sabato ___ a calcio con gli amici.', '*gioco / suono / faccio'),
    choice('Ho due biglietti per il concerto, ___ con me?', '*vieni / vai / vado'),
    order('Che | cosa | fai | nel | tempo | libero | ?'),
    listen('Stasera esco con gli amici.'),
  ],
  words: [
    ['andare', 'идти, ехать'], ['venire', 'приходить'], ['fare', 'делать'], ['uscire', 'выходить, гулять'], ['stare', 'находиться, быть (о самочувствии)'],
    ['dare', 'давать'], ['sapere', 'знать'], ['bere', 'пить'], ['dire', 'говорить, сказать'], ['rimanere', 'оставаться'],
    ['scegliere', 'выбирать'], ['il tempo libero', 'свободное время'], ['la palestra', 'спортзал'], ['il cinema', 'кино'], ['il teatro', 'театр'],
    ['il concerto', 'концерт'], ['il calcio', 'футбол'], ['giocare', 'играть (в игру)'], ['suonare', 'играть (на инструменте)'], ['ballare', 'танцевать'],
    ['la passeggiata', 'прогулка'], ['spesso', 'часто'], ['qualche volta', 'иногда'], ['mai', 'никогда'], ['stasera', 'сегодня вечером'],
  ],
}

const u2Invito: ItLesson = {
  id: 'u2-2',
  title: 'Vieni con noi?',
  ru: 'Пригласить, согласиться, отказаться',
  theory: [
    { h: 'Пригласить' },
    { ex: [['Vuoi venire al cinema?', 'Хочешь пойти в кино?'], ['Perché non andiamo a mangiare una pizza?', 'Почему бы нам не сходить поесть пиццу?'], ['Che ne dici di andare al mare?', 'Как насчёт того, чтобы поехать на море?'], ['Ti va di uscire stasera?', 'Не хочешь погулять сегодня вечером?'], ['Andiamo a ballare?', 'Пойдём потанцуем?']] },
    { tip: 'После **che ne dici di** и **ti va di** — инфинитив: Che ne dici di **andare**…?' },
    { h: 'Согласиться' },
    { ex: [['Sì, volentieri!', 'С удовольствием!'], ['Perché no?', 'Почему бы и нет?'], ['D’accordo!', 'Договорились!'], ['Ottima idea! / Buona idea!', 'Отличная идея!'], ['Certo!', 'Конечно!']] },
    { h: 'Отказаться (вежливо)' },
    { ex: [['Mi dispiace, non posso.', 'Мне жаль, не могу.'], ['Purtroppo devo lavorare.', 'К сожалению, мне надо работать.'], ['Ho già un impegno.', 'У меня уже есть планы.'], ['Magari la prossima volta!', 'Может, в следующий раз!'], ['No, grazie.', 'Нет, спасибо.']] },
    { tip: 'Итальянцы редко говорят просто «no» — обычно добавляют **mi dispiace** и причину: «Mi dispiace, stasera non posso, devo studiare».' },
  ],
  exercises: [
    choice('— Ho due biglietti per il concerto. Vuoi venire? — Certo! ___', '*Vengo volentieri! / Mi dispiace. / No, grazie!'),
    choice('— Cosa fai stasera? Esci con noi? — Stasera ___, voglio studiare.', '*non posso / sì, grazie / perché no'),
    choice('— Perché non andiamo a mangiare una pizza? — ___ Prima però devo telefonare a casa.', '*Perché no? / No, grazie! / Non posso venire.'),
    choice('— ___ andare al mare con loro? — Sì, buona idea!', '*Che ne dici di / D’accordo / Perché non'),
    choice('— Domani vieni da zia Mariella? — ___, purtroppo ho un esame.', '*Mi dispiace / Ottima idea / D’accordo'),
    choice('— Sabato andiamo alla Scala? — ___, venerdì partiamo per Perugia.', '*Magari la prossima volta / Perché no / D’accordo'),
    fill('Che ne dici di ___ al cinema? (andare)', 'andare', 'После che ne dici di — инфинитив.'),
    fill('Ti ___ di uscire stasera?', 'va'),
    fill('Mi ___, non posso.', 'dispiace'),
    match('Volentieri! = С удовольствием! | Purtroppo = К сожалению | D’accordo! = Договорились! | Ho già un impegno = У меня уже есть планы | Magari = Может быть'),
    dialogue('Laura: Che ne dici di andare alla mostra sabato? >> Paolo: Mi (dispiace), sabato non posso. >> Laura: E domenica? >> Paolo: Perché (no)? Ottima idea!'),
    order('Perché | non | andiamo | a | ballare | ?'),
    tf('«Ti va di uscire?» — это вопрос «Тебе идёт гулять?».', false, 'Ti va di…? = «Не хочешь…? / Есть желание…?».'),
    listen('Sì, volentieri! A che ora?'),
  ],
  words: [
    ['l’invito', 'приглашение'], ['invitare', 'приглашать'], ['volentieri', 'с удовольствием'], ['d’accordo', 'договорились, согласна'], ['certo', 'конечно'],
    ['purtroppo', 'к сожалению'], ['mi dispiace', 'мне жаль'], ['l’impegno', 'дело, планы'], ['la prossima volta', 'в следующий раз'], ['magari', 'может быть; хорошо бы'],
    ['l’idea', 'идея'], ['il biglietto', 'билет'], ['la mostra', 'выставка'], ['la festa', 'праздник, вечеринка'], ['libero', 'свободный'],
  ],
}

const u2Modali: ItLesson = {
  id: 'u2-3',
  title: 'Scusi, posso entrare?',
  ru: 'Модальные глаголы: potere, volere, dovere',
  book: 'Una grammatica per tutti: «I verbi modali»',
  theory: [
    { table: [
      ['', 'potere (мочь)', 'volere (хотеть)', 'dovere (быть должным)'],
      ['io', 'posso', 'voglio', 'devo'],
      ['tu', 'puoi', 'vuoi', 'devi'],
      ['lui / lei', 'può', 'vuole', 'deve'],
      ['noi', 'possiamo', 'vogliamo', 'dobbiamo'],
      ['voi', 'potete', 'volete', 'dovete'],
      ['loro', 'possono', 'vogliono', 'devono'],
    ] },
    { p: 'После модального глагола идёт **инфинитив**, как в русском: **Posso entrare?** — Можно войти? **Voglio visitare** Firenze. — Хочу посетить Флоренцию. **Devo lavorare.** — Мне надо работать.' },
    { tip: '**Posso…?** — самый вежливый способ попросить: «Posso aprire la finestra?», «Posso pagare con la carta?». А **vorrei** (хотела бы) мягче, чем voglio: в кафе говорят «Vorrei un caffè».' },
    { p: 'Отрицание — **non** перед модальным глаголом: **Non posso** venire. **Non devi** preoccuparti.' },
  ],
  exercises: [
    fill('Io ___ visitare Firenze. (volere)', 'voglio'),
    fill('Noi ___ visitare Firenze. (volere)', 'vogliamo'),
    fill('___ uscire con noi stasera? (volere, voi)', 'Volete | volete'),
    fill('Alba e Chiara non ___ restare oggi. (potere)', 'possono'),
    fill('Sergio non ___ restare oggi. (potere)', 'può'),
    fill('Ragazzi, ___ andare perché il treno parte! (dovere)', 'dovete'),
    fill('Luigi, ___ andare, è tardi! (dovere)', 'devi'),
    fill('Se viene anche Bruno, ___ fare una partita a carte. (potere, noi)', 'possiamo'),
    fill('Giulia ___ suonare in un gruppo musicale. (volere)', 'vuole'),
    fill('Domani ___ portare Marco all’aeroporto. (dovere, io)', 'devo'),
    choice('Scusi, ___ entrare?', '*posso / devo / voglio'),
    choice('Tutti i bambini ___ andare a scuola.', '*devono / possono / vogliono'),
    match('posso = могу | vuoi = хочешь | deve = должен | possiamo = можем | vogliono = хотят'),
    order('Non | posso | venire | stasera'),
    listen('Posso pagare con la carta?'),
  ],
  words: [
    ['potere', 'мочь'], ['volere', 'хотеть'], ['dovere', 'быть должным'], ['vorrei', 'я хотела бы'], ['entrare', 'входить'],
    ['restare', 'оставаться'], ['visitare', 'посещать'], ['portare', 'приносить, отвозить'], ['pagare', 'платить'], ['la carta', 'карта (банковская); бумага'],
    ['tardi', 'поздно'], ['presto', 'рано; скоро'], ['l’aeroporto', 'аэропорт'], ['la partita', 'матч, партия'], ['il gruppo', 'группа'],
  ],
}

const u2Casa: ItLesson = {
  id: 'u2-4',
  title: 'Dove abiti?',
  ru: 'Адрес и квартира, числа до 2000, порядковые числительные',
  theory: [
    { h: 'Адрес и дом' },
    { ex: [['Abito in via Garibaldi, numero 12.', 'Я живу на улице Гарибальди, дом 12.'], ['Abito in un appartamento al terzo piano.', 'Я живу в квартире на третьем этаже.'], ['L’appartamento ha due camere, la cucina e il bagno.', 'В квартире две комнаты, кухня и ванная.'], ['Pago 500 euro d’affitto.', 'Плачу 500 евро за аренду.'], ['Abito in centro / in periferia.', 'Живу в центре / на окраине.']] },
    { h: 'Числа 30–2000' },
    { table: [
      ['30 trenta', '40 quaranta', '50 cinquanta', '60 sessanta'],
      ['70 settanta', '80 ottanta', '90 novanta', '100 cento'],
      ['200 duecento', '300 trecento', '1000 mille', '2000 duemila'],
    ], head: false },
    { p: 'Числа пишутся **одним словом**: 312 = **trecentododici**, 1.250 = **milleduecentocinquanta**. Перед uno и otto выпадает гласная: trent**uno**, quarant**otto**. На конце -tré с ударением: trentatré.' },
    { tip: '**mille** → **mila** во множественном: mille, duemila, tremila.' },
    { h: 'Порядковые: первый, второй…' },
    { table: [
      ['1° primo', '2° secondo', '3° terzo', '4° quarto', '5° quinto'],
      ['6° sesto', '7° settimo', '8° ottavo', '9° nono', '10° decimo'],
    ], head: false },
    { p: 'Порядковые — это прилагательные, они согласуются: il prim**o** piano, la prim**a** volta, le prim**e** lezioni. Дальше десяти: -esimo: undic**esimo**, vent**esimo**.' },
  ],
  exercises: [
    fill('L’appartamento è al ___ piano. (3°)', 'terzo'),
    fill('È la ___ volta che vengo in Italia. (1ª)', 'prima', 'Volta — женский род: prima.'),
    fill('Abito al ___ piano, senza ascensore! (6°)', 'sesto'),
    choice('312 =', '*trecentododici / tre cento dodici / trecentodue'),
    choice('48 =', '*quarantotto / quarantaotto / quarantotte'),
    choice('2000 =', '*duemila / duemille / due mille'),
    choice('100 =', '*cento / cente / mille'),
    match('trenta = 30 | cinquanta = 50 | settanta = 70 | novanta = 90 | sessanta = 60'),
    fill('Quanto paghi d’___? — 500 euro.', 'affitto'),
    fill('Abiti in centro? — No, abito in ___.', 'periferia'),
    fill('Carla abita in un piccolo appartamento: cucina, bagno e camera da ___.', 'letto'),
    choice('— Qual è il tuo indirizzo? — ___', '*Via Roma, 15. / Sono di Roma. / Ho 15 anni.'),
    order('Abito | in | un | appartamento | al | secondo | piano'),
    listen('Abito in via Verdi, numero ventotto.'),
  ],
  words: [
    ['l’indirizzo', 'адрес'], ['l’appartamento', 'квартира'], ['il piano', 'этаж'], ['l’ascensore', 'лифт'], ['la camera da letto', 'спальня'],
    ['la cucina', 'кухня'], ['il soggiorno', 'гостиная'], ['il bagno', 'ванная'], ['l’affitto', 'аренда'], ['la periferia', 'окраина'],
    ['vicino', 'близко'], ['lontano', 'далеко'], ['comodo', 'удобный'], ['trenta', 'тридцать'], ['cinquanta', 'пятьдесят'],
    ['cento', 'сто'], ['mille', 'тысяча'], ['primo', 'первый'], ['secondo', 'второй'], ['terzo', 'третий'],
  ],
}

const u2Prep: ItLesson = {
  id: 'u2-5',
  title: 'Vado a Roma, in centro, da Michela',
  ru: 'Куда идём: предлоги a, in, da, al',
  book: 'Una grammatica per tutti: «Preposizioni: in o a?»',
  theory: [
    { p: 'После **andare, essere, abitare** выбор предлога зависит от места. Эти сочетания лучше запоминать готовыми.' },
    { table: [
      ['предлог', 'с чем', 'примеры'],
      ['a', 'города, «дома», некоторые места', 'a Roma, a casa, a scuola, a teatro, a letto, a piedi'],
      ['in', 'страны и регионы, «внутри» помещения, транспорт', 'in Italia, in Sicilia, in centro, in ufficio, in banca, in palestra, in biblioteca, in montagna, in vacanza, in macchina, in treno, in aereo'],
      ['da', 'к человеку (к кому-то домой)', 'da Michela, da me, dal medico'],
      ['al / alla', 'места с артиклем', 'al cinema, al bar, al ristorante, al mare, al supermercato'],
    ] },
    { tip: 'Запомни пары: **in** montagna, но **al** mare; **a** teatro, но **al** cinema; **in** treno, но **a** piedi.' },
    { p: '**a + инфинитив** — «идти что-то делать»: Vado **a** mangiare. Vieni **a** ballare?' },
    { ex: [['Vado a casa.', 'Иду домой.'], ['Lavoro in un ufficio.', 'Работаю в офисе.'], ['Stasera andiamo da Marco.', 'Вечером идём к Марко.'], ['Vado al cinema con Anna.', 'Иду в кино с Анной.'], ['Prendo l’autobus per non fare tardi.', 'Сяду на автобус, чтобы не опоздать.']] },
  ],
  exercises: [
    fill('Carla abita ___ Roma.', 'a'),
    fill('Il suo appartamento è ___ centro.', 'in'),
    fill('Carla lavora part-time ___ un ufficio.', 'in'),
    fill('La sera va ___ bar o da Michela.', 'al'),
    fill('Spesso vanno ___ teatro.', 'a'),
    fill('Piero va ___ biblioteca tutti i giorni.', 'in'),
    fill('Quest’anno vado ___ vacanza in Sardegna.', 'in'),
    fill('Andiamo ___ mare o in montagna?', 'al'),
    fill('Stasera ceniamo ___ Antonio.', 'da', 'К человеку домой — da.'),
    fill('Vai a piedi? — No, vado ___ autobus.', 'in'),
    choice('Vado ___ Italia per studiare.', '*in / a / da'),
    choice('Domani devo andare ___ medico.', '*dal / al / in'),
    choice('Perché non vieni ___ ballare?', '*a / in / da', 'a + инфинитив.'),
    order('Il | fine | settimana | andiamo | in | montagna'),
    listen('Stasera vado al cinema con Anna.'),
  ],
  words: [
    ['la biblioteca', 'библиотека'], ['la banca', 'банк'], ['l’ufficio', 'офис'], ['il supermercato', 'супермаркет'], ['il ristorante', 'ресторан'],
    ['il mare', 'море'], ['la montagna', 'горы'], ['la vacanza', 'отпуск, каникулы'], ['la macchina', 'машина'], ['l’autobus', 'автобус'],
    ['a piedi', 'пешком'], ['il medico', 'врач'], ['il letto', 'кровать'], ['la gita', 'поездка, экскурсия'], ['fare tardi', 'опаздывать'],
  ],
}

const u2Ora: ItLesson = {
  id: 'u2-6',
  title: 'Che giorno è? Che ore sono?',
  ru: 'Дни недели и время',
  theory: [
    { h: 'Дни недели' },
    { p: '**lunedì, martedì, mercoledì, giovedì, venerdì, sabato, domenica.** Пишутся с маленькой буквы. Все мужского рода, кроме **la domenica**.' },
    { tip: '**Sabato** vado al mare = в эту субботу. **Il sabato** vado al mare = по субботам (каждую субботу).' },
    { ex: [['oggi', 'сегодня'], ['domani', 'завтра'], ['dopodomani', 'послезавтра'], ['ieri', 'вчера'], ['il fine settimana', 'выходные'], ['la mattina, il pomeriggio, la sera, la notte', 'утро, день, вечер, ночь']] },
    { h: 'Который час?' },
    { p: 'Спросить можно двумя способами: **Che ora è?** или **Che ore sono?** Ответ — **Sono le** + число (часы во множественном числе), но **È l’una**, **È mezzogiorno**, **È mezzanotte**.' },
    { table: [
      ['время', 'по-итальянски'],
      ['3:00', 'Sono le tre.'],
      ['1:00', 'È l’una.'],
      ['8:15', 'Sono le otto e un quarto.'],
      ['8:30', 'Sono le otto e mezza.'],
      ['8:45', 'Sono le nove meno un quarto.'],
      ['4:50', 'Sono le cinque meno dieci.'],
      ['12:00', 'È mezzogiorno.'],
    ] },
    { h: 'В котором часу?' },
    { p: '**A che ora?** — **Alle** otto, **alle** nove e mezza, но **all’una**, **a** mezzogiorno. Расписание: **dalle** 9 **alle** 18 (с 9 до 18).' },
  ],
  exercises: [
    choice('Il giorno dopo il mercoledì è…', '*giovedì / martedì / venerdì'),
    choice('Il giorno prima della domenica è…', '*sabato / lunedì / venerdì'),
    choice('Il settimo giorno della settimana è…', '*domenica / sabato / lunedì'),
    choice('По субботам я играю в теннис:', '*Il sabato gioco a tennis. / Sabato gioco a tennis. / In sabato gioco a tennis.'),
    choice('1:00 =', '*È l’una. / Sono le una. / È le una.'),
    choice('8:30 =', '*Sono le otto e mezza. / Sono le otto e un quarto. / Sono le nove meno mezza.'),
    choice('4:45 =', '*Sono le cinque meno un quarto. / Sono le quattro meno un quarto. / Sono le cinque e un quarto.'),
    fill('Che ore sono? — ___ le tre.', 'Sono | sono'),
    fill('A che ora parte il treno? — ___ sette.', 'Alle | alle'),
    fill('Lavoro ___ 9 alle 18.', 'dalle'),
    choice('Il negozio apre ___.', '*all’una / alle una / a l’una', 'Перед una — all’una.'),
    fill('Domani è sabato, e ___ è domenica.', 'dopodomani'),
    match('lunedì = понедельник | mercoledì = среда | venerdì = пятница | domani = завтра | ieri = вчера'),
    order('A | che | ora | comincia | la | lezione | ?'),
    listen('Sono le dieci e un quarto.'),
  ],
  words: [
    ['lunedì', 'понедельник'], ['martedì', 'вторник'], ['mercoledì', 'среда'], ['giovedì', 'четверг'], ['venerdì', 'пятница'],
    ['sabato', 'суббота'], ['domenica', 'воскресенье'], ['la settimana', 'неделя'], ['il fine settimana', 'выходные'], ['oggi', 'сегодня'],
    ['domani', 'завтра'], ['ieri', 'вчера'], ['il pomeriggio', 'день (после обеда)'], ['l’ora', 'час'], ['il quarto', 'четверть'],
    ['mezzo / mezza', 'половина'], ['mezzogiorno', 'полдень'], ['mezzanotte', 'полночь'], ['il minuto', 'минута'], ['aprire / chiudere', 'открывать / закрывать'],
  ],
}

const u2Test: ItLesson = {
  id: 'u2-test',
  title: 'Test finale',
  ru: 'Итоговый тест урока 2',
  theory: [{ p: 'Проверь себя: неправильные и модальные глаголы, приглашения, предлоги, числа, время.' }],
  exercises: [
    fill('Noi, il fine settimana, ___ spesso al lago. (andare)', 'andiamo'),
    fill('Franco, se vai al cinema, ___ anch’io con te. (venire)', 'vengo'),
    fill('Aldo e Massimo ___ un lavoro molto interessante. (fare)', 'fanno'),
    fill('Lucia e Dario ___ in Vespa. (uscire)', 'escono'),
    fill('Scusi signora, ___ dov’è via Mazzini? (sapere, Lei)', 'sa'),
    fill('Purtroppo stasera non ___ venire. (potere, io)', 'posso'),
    fill('Tutti ___ imparare il pianoforte. (volere)', 'vogliono'),
    choice('— Perché non andiamo al mare? — ___', '*Ottima idea! / Mi dispiace, sì. / Perché sì.'),
    choice('Domani vado ___ Milano per lavoro.', '*a / in / da'),
    choice('Il pomeriggio studio ___ biblioteca.', '*in / a / al'),
    choice('Stasera mangiamo ___ zia Mariella.', '*da / a / in'),
    choice('450 =', '*quattrocentocinquanta / quattrocento cinquanta / quattrocinquanta'),
    choice('12:45 =', '*È l’una meno un quarto. / Sono le dodici meno un quarto. / Sono le una meno un quarto.'),
    fill('La lezione comincia ___ nove e mezza.', 'alle'),
    order('Che | ne | dici | di | andare | al | cinema | ?'),
  ],
  words: [],
}

/* ============================================================
   Units 1–5: outlines (lessons are added one by one)
   ============================================================ */

export const UNITS: Unit[] = [
  {
    id: 'intro',
    n: '0',
    title: 'Benvenuti!',
    ru: 'Вводный урок',
    topics: 'алфавит, род и число, essere, артикли, avere, числа 1–30',
    lessons: [alfabeto, genere, essere, articolo, avere, introTest],
  },
  { id: 'u1', n: '1', title: 'Un nuovo inizio', ru: 'Новое начало', topics: 'глаголы на -are/-ere/-ire, артикли un/uno/una, прилагательные на -e, «Lei», внешность', lessons: [u1Presente, u1Articolo, u1DiDove, u1Lei, u1Come, u1Test] },
  { id: 'u2', n: '2', title: 'Tempo libero', ru: 'Свободное время', topics: 'неправильные глаголы, приглашения, potere/volere/dovere, дом и числа, предлоги, время и дни недели', lessons: [u2Irregolari, u2Invito, u2Modali, u2Casa, u2Prep, u2Ora, u2Test] },
  { id: 'u3', n: '3', title: 'In contatto', ru: 'На связи', topics: 'предлоги с артиклем, c’è/ci sono, partitivo, mio/tuo/suo, месяцы', lessons: [] },
  { id: 'u4', n: '4', title: 'Buon fine settimana!', ru: 'Хороших выходных!', topics: 'passato prossimo, essere или avere, неправильные причастия, бар', lessons: [] },
  { id: 'u5', n: '5', title: 'Tempo di vacanze', ru: 'Время отпуска', topics: 'futuro semplice и composto, погода, поезд, праздники', lessons: [] },
]

export const ALL_LESSONS = UNITS.flatMap((u) => u.lessons)
export const lessonById = (id: string) => ALL_LESSONS.find((l) => l.id === id) ?? null
