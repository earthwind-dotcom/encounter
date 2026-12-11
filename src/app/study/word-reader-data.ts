import 'server-only';
import { getPassage, parseRefs, refLabel } from '@/lib/bible';
import { bookName } from '@/lib/bible-books';
import { pick, type Lang } from '@/lib/i18n';
import { getReaderVerses } from '@/lib/word-study';
import type { WordReaderLabels, WordReaderPassage } from '@/components/word-study/word-reader';

/**
 * A passage for the tap-a-word reader: the WEB to read, the BSB to study. Null if it isn't found.
 * Book names in its labels are in the reader's language.
 */
export function readerPassage(ref: string, label: string | undefined, lang: Lang): WordReaderPassage | null {
  const r = parseRefs(ref)[0];
  if (!r) return null;
  const read = getPassage(r, 80);
  const words = getReaderVerses(r, 80);
  if (!read.length && !words.length) return null;
  return { label: label ?? refLabel(r, lang), book: r.book, bookName: bookName(r.book, lang), lang, read, words };
}

const L = {
  read: { en: 'Read', es: 'Leer', pt: 'Ler' },
  study: { en: 'Word study', es: 'Palabras', pt: 'Palavras' },
  hint: { en: 'Tap any word to see the Hebrew or Greek behind it.', es: 'Toca cualquier palabra para ver el hebreo o el griego detrás.', pt: 'Toque em qualquer palavra para ver o hebraico ou o grego por trás dela.' },
  studyTranslation: { en: 'Berean Standard Bible', es: 'Berean Standard Bible (inglés)', pt: 'Berean Standard Bible (inglês)' },
  close: { en: 'Close', es: 'Cerrar', pt: 'Fechar' },
  original: { en: 'The original word', es: 'La palabra original', pt: 'A palavra original' },
  meaning: { en: 'Range of meaning', es: 'Rango de significado', pt: 'Faixa de significado' },
  family: { en: 'See its word family', es: 'Ver su familia de palabras', pt: 'Ver sua família de palavras' },
  fullEntry: { en: 'Full dictionary entry', es: 'Entrada completa del diccionario', pt: 'Verbete completo do dicionário' },
  shorter: { en: 'Show less', es: 'Mostrar menos', pt: 'Mostrar menos' },
  inPassage: { en: '{n} times in this passage', es: '{n} veces en este pasaje', pt: '{n} vezes nesta passagem' },
  usedIn: { en: 'Used in {n} verses', es: 'Usada en {n} versículos', pt: 'Usada em {n} versículos' },
  all: { en: 'Whole Bible', es: 'Toda la Biblia', pt: 'Bíblia inteira' },
  inBook: { en: 'In {book}', es: 'En {book}', pt: 'Em {book}' },
  more: { en: 'Show more', es: 'Ver más', pt: 'Ver mais' },
  save: { en: 'Save to my notebook', es: 'Guardar en mi cuaderno', pt: 'Salvar no meu caderno' },
  saved: { en: 'Saved to your word study', es: 'Guardado en tu estudio de palabra', pt: 'Salvo no seu estudo de palavras' },
  saveFailed: { en: 'Not saved. Try again.', es: 'No se guardó. Intenta de nuevo.', pt: 'Não foi salvo. Tente de novo.' },
  startNotebook: { en: 'Start a notebook to save words', es: 'Empieza un cuaderno para guardar palabras', pt: 'Comece um caderno para salvar palavras' },
  loading: { en: 'Looking it up', es: 'Buscando', pt: 'Buscando' },
  failed: { en: 'Couldn’t load this word. Check your connection.', es: 'No se pudo cargar esta palabra. Revisa tu conexión.', pt: 'Não foi possível carregar esta palavra. Verifique sua conexão.' },
  credit: {
    en: 'Text, word links, verses and counts: Berean Standard Bible tables (public domain). Definitions: STEPBible lexicons (Greek from Abbott-Smith’s Manual Greek Lexicon, 1922), CC BY 4.0, from',
    es: 'Texto, enlaces de palabras, versículos y conteos: tablas de la Berean Standard Bible (dominio público). Definiciones (en inglés): léxicos de STEPBible (el griego, del Manual Greek Lexicon de Abbott-Smith, 1922), CC BY 4.0, de',
    pt: 'Texto, links das palavras, versículos e contagens: tabelas da Berean Standard Bible (domínio público). Definições (em inglês): léxicos do STEPBible (o grego, do Manual Greek Lexicon de Abbott-Smith, 1922), CC BY 4.0, de',
  },
  creditStep: { en: 'STEP Bible', es: 'STEP Bible', pt: 'STEP Bible' },
  basicMeaning: { en: 'Basic meaning', es: 'Sentido básico', pt: 'Sentido básico' },
  noteTitle: { en: 'Translation note', es: 'Nota de traducción', pt: 'Nota de tradução' },
  noteFrom: {
    en: 'From the Berean Standard Bible’s notes on this verse.',
    es: 'De las notas de la Berean Standard Bible sobre este versículo (en inglés).',
    pt: 'Das notas da Berean Standard Bible sobre este versículo (em inglês).',
  },

  noteKey: { en: 'Abbreviations', es: 'Abreviaturas', pt: 'Abreviaturas' },
  aramaic: { en: 'Aramaic', es: 'Arameo', pt: 'Aramaico' },
  aramaicNote: {
    en: 'This part of the Bible is written in Aramaic, a sister language of Hebrew. Strong’s numbers file its words with the Hebrew ones.',
    es: 'Esta parte de la Biblia está escrita en arameo, una lengua hermana del hebreo. Los números de Strong archivan sus palabras con las hebreas.',
    pt: 'Esta parte da Bíblia está escrita em aramaico, uma língua irmã do hebraico. Os números de Strong arquivam suas palavras junto com as hebraicas.',
  },
  formOf: {
    en: 'Same verb as {head} ({gloss}): this is its {tense}. Strong’s gives it its own number; together they’re used in {n} verses.',
    es: 'Mismo verbo que {head} ({gloss}): esta es su {tense}. Strong le da un número propio; juntos se usan en {n} versículos.',
    pt: 'Mesmo verbo que {head} ({gloss}): esta é a sua {tense}. Strong lhe dá um número próprio; juntos são usados em {n} versículos.',
  },
  forms: {
    en: 'Other tenses of this verb have their own Strong’s numbers. With them, it’s used in {n} verses.',
    es: 'Otros tiempos de este verbo tienen su propio número de Strong. Con ellos, se usa en {n} versículos.',
    pt: 'Outros tempos deste verbo têm seu próprio número de Strong. Com eles, é usado em {n} versículos.',
  },
  lookUp: { en: 'Look up {lemma}', es: 'Ver {lemma}', pt: 'Ver {lemma}' },
  backTo: { en: 'Back to {lemma}', es: 'Volver a {lemma}', pt: 'Voltar para {lemma}' },
  indexLemma: {
    en: 'Strong’s index files it under {index}, a present form the New Testament never uses. Dictionaries list it as {lemma}, “I know”.',
    es: 'El índice de Strong lo archiva bajo {index}, una forma de presente que el Nuevo Testamento nunca usa. Los diccionarios lo registran como {lemma}, “sé”.',
    pt: 'O índice de Strong o arquiva sob {index}, uma forma de presente que o Novo Testamento nunca usa. Os dicionários o registram como {lemma}, “sei”.',
  },
  homonym: { en: 'A different word, spelled the same', es: 'Otra palabra con la misma grafía', pt: 'Outra palavra com a mesma grafia' },
  homonymNote: {
    en: 'Strong’s gives both words one number, so a few of the verses listed may use this other word. Context decides which.',
    es: 'Strong da a las dos palabras un solo número, así que algunos de los versículos de la lista pueden usar esta otra palabra. El contexto decide cuál.',
    pt: 'Strong dá às duas palavras um só número, então alguns dos versículos da lista podem usar esta outra palavra. O contexto decide qual.',
  },

  plainGrammar: { en: 'What the form does', es: 'Qué hace esta forma', pt: 'O que esta forma faz' },
  grammar: { en: 'Grammar terms', es: 'Términos de gramática', pt: 'Termos de gramática' },
  watchOut: { en: 'Watch out', es: 'Cuidado', pt: 'Cuidado' },
  noteVerse: { en: 'See it in', es: 'Míralo en', pt: 'Veja em' },
  chartTitle: { en: 'Where it’s used', es: 'Dónde se usa', pt: 'Onde é usada' },
  chartSummary: { en: 'Verses in each book, the books that use it most', es: 'Versículos por libro, los libros que más la usan', pt: 'Versículos por livro, os livros que mais a usam' },
  chartBook: { en: 'Book', es: 'Libro', pt: 'Livro' },
  chartVerses: { en: 'Verses', es: 'Versículos', pt: 'Versículos' },
  chartAll: { en: 'All {n} books, in Bible order', es: 'Los {n} libros, en el orden de la Biblia', pt: 'Os {n} livros, na ordem da Bíblia' },
  chartHere: { en: 'this book', es: 'este libro', pt: 'este livro' },
  keysHint: { en: 'Use the arrow keys to move between words, and Enter to open one.', es: 'Usa las flechas para moverte entre palabras y Enter para abrir una.', pt: 'Use as setas para mover entre as palavras e Enter para abrir uma.' },
} as const;

const TENSES = {
  aorist: { en: 'past (aorist) form', es: 'forma de pasado (aoristo)', pt: 'forma de passado (aoristo)' },
  future: { en: 'future form', es: 'forma de futuro', pt: 'forma de futuro' },
} as const;

/** The sigla in the BSB's notes, spelled out. Only the ones a verse's notes use are shown. */
const ABBR: Record<string, Record<Lang, string>> = {
  MT: { en: 'Masoretic Text, the standard Hebrew text', es: 'Texto Masorético, el texto hebreo estándar', pt: 'Texto Massorético, o texto hebraico padrão' },
  LXX: { en: 'Septuagint, the ancient Greek translation of the Old Testament', es: 'Septuaginta, la antigua traducción griega del Antiguo Testamento', pt: 'Septuaginta, a antiga tradução grega do Antigo Testamento' },
  DSS: { en: 'Dead Sea Scrolls', es: 'Manuscritos del mar Muerto', pt: 'Manuscritos do mar Morto' },
  SP: { en: 'Samaritan Pentateuch', es: 'Pentateuco samaritano', pt: 'Pentateuco samaritano' },
  SBL: { en: 'SBL Greek New Testament (2010)', es: 'Nuevo Testamento griego de la SBL (2010)', pt: 'Novo Testamento grego da SBL (2010)' },
  NA: { en: 'Nestle-Aland Greek New Testament', es: 'Nuevo Testamento griego Nestle-Aland', pt: 'Novo Testamento grego Nestle-Aland' },
  NE: { en: 'Nestle’s Greek New Testament (1904)', es: 'Nuevo Testamento griego de Nestle (1904)', pt: 'Novo Testamento grego de Nestle (1904)' },
  WH: { en: 'Westcott and Hort’s Greek New Testament (1881)', es: 'Nuevo Testamento griego de Westcott y Hort (1881)', pt: 'Novo Testamento grego de Westcott e Hort (1881)' },
  ECM: { en: 'Editio Critica Maior, the large critical edition of the Greek New Testament', es: 'Editio Critica Maior, la gran edición crítica del Nuevo Testamento griego', pt: 'Editio Critica Maior, a grande edição crítica do Novo Testamento grego' },
  BYZ: { en: 'Byzantine text, the form found in most later Greek manuscripts', es: 'Texto bizantino, la forma de la mayoría de los manuscritos griegos tardíos', pt: 'Texto bizantino, a forma da maioria dos manuscritos gregos tardios' },
  TR: { en: 'Textus Receptus, the Greek text behind the King James Version', es: 'Textus Receptus, el texto griego detrás de la Reina-Valera y la King James', pt: 'Textus Receptus, o texto grego por trás da King James e da Almeida' },
  PT: { en: 'Patriarchal Text (1904), the Greek Orthodox Church’s edition', es: 'Texto Patriarcal (1904), la edición de la Iglesia ortodoxa griega', pt: 'Texto Patriarcal (1904), a edição da Igreja ortodoxa grega' },
  HF: { en: 'Hodges and Farstad’s Majority Text', es: 'Texto Mayoritario de Hodges y Farstad', pt: 'Texto Majoritário de Hodges e Farstad' },
};

export function readerLabels(lang: Lang, base: { title: string; readAll: string; fold: string; readTranslation?: string; note?: string }): WordReaderLabels {
  const out = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, pick(v, lang)])) as Record<keyof typeof L, string>;
  const abbr = Object.fromEntries(Object.entries(ABBR).map(([k, v]) => [k, pick(v, lang)]));
  const tenses = { aorist: pick(TENSES.aorist, lang), future: pick(TENSES.future, lang) };
  return { ...out, abbr, tenses, readTranslation: 'World English Bible', ...base };
}
