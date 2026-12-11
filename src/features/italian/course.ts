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
  { id: 'u1', n: '1', title: 'Un nuovo inizio', ru: 'Новое начало', topics: 'глаголы на -are/-ere/-ire, артикли un/uno/una, прилагательные на -e, «Lei»', lessons: [] },
  { id: 'u2', n: '2', title: 'Tempo libero', ru: 'Свободное время', topics: 'неправильные глаголы, potere/volere/dovere, предлоги, время и дни недели', lessons: [] },
  { id: 'u3', n: '3', title: 'In contatto', ru: 'На связи', topics: 'предлоги с артиклем, c’è/ci sono, partitivo, mio/tuo/suo, месяцы', lessons: [] },
  { id: 'u4', n: '4', title: 'Buon fine settimana!', ru: 'Хороших выходных!', topics: 'passato prossimo, essere или avere, неправильные причастия, бар', lessons: [] },
  { id: 'u5', n: '5', title: 'Tempo di vacanze', ru: 'Время отпуска', topics: 'futuro semplice и composto, погода, поезд, праздники', lessons: [] },
]

export const ALL_LESSONS = UNITS.flatMap((u) => u.lessons)
export const lessonById = (id: string) => ALL_LESSONS.find((l) => l.id === id) ?? null
