import 'server-only';
import { getPassage, parseRefs } from '@/lib/bible';
import { BOOK_CODES, BOOK_NAMES } from '@/lib/bible-books';
import { pick, type Lang } from '@/lib/i18n';
import { getReaderVerses } from '@/lib/word-study';
import type { WordReaderLabels, WordReaderPassage } from '@/components/word-study/word-reader';

/** A passage for the tap-a-word reader: the WEB to read, the BSB to study. Null if it isn't found. */
export function readerPassage(ref: string, label?: string): WordReaderPassage | null {
  const r = parseRefs(ref)[0];
  if (!r) return null;
  const read = getPassage(r, 80);
  const words = getReaderVerses(r, 80);
  if (!read.length && !words.length) return null;
  const bookName = BOOK_NAMES[(BOOK_CODES as readonly string[]).indexOf(r.book)] ?? r.book;
  return { label: label ?? r.label, book: r.book, bookName, read, words };
}

const L = {
  read: { en: 'Read', es: 'Leer' },
  study: { en: 'Word study', es: 'Palabras' },
  hint: { en: 'Tap any word to see the Hebrew or Greek behind it.', es: 'Toca cualquier palabra para ver el hebreo o el griego detrás.' },
  studyTranslation: { en: 'Berean Standard Bible', es: 'Berean Standard Bible (inglés)' },
  close: { en: 'Close', es: 'Cerrar' },
  original: { en: 'The original word', es: 'La palabra original' },
  meaning: { en: 'Range of meaning', es: 'Rango de significado' },
  fullEntry: { en: 'Read the full entry', es: 'Leer la entrada completa' },
  shorter: { en: 'Show less', es: 'Mostrar menos' },
  inPassage: { en: '{n} times in this passage', es: '{n} veces en este pasaje' },
  usedIn: { en: 'Used in {n} verses', es: 'Usada en {n} versículos' },
  all: { en: 'Whole Bible', es: 'Toda la Biblia' },
  inBook: { en: 'In {book}', es: 'En {book}' },
  more: { en: 'Show more', es: 'Ver más' },
  save: { en: 'Save to my notebook', es: 'Guardar en mi cuaderno' },
  saved: { en: 'Saved to your word study', es: 'Guardado en tu estudio de palabra' },
  saveFailed: { en: 'Not saved. Try again.', es: 'No se guardó. Intenta de nuevo.' },
  startNotebook: { en: 'Start a notebook to save words', es: 'Empieza un cuaderno para guardar palabras' },
  loading: { en: 'Looking it up', es: 'Buscando' },
  failed: { en: 'Couldn’t load this word. Check your connection.', es: 'No se pudo cargar esta palabra. Revisa tu conexión.' },
  credit: {
    en: 'Text and word links: Berean Standard Bible (public domain). Definitions: STEPBible lexicons, CC BY 4.0, from',
    es: 'Texto y enlaces de palabras: Berean Standard Bible (dominio público). Definiciones (en inglés): léxicos de STEPBible, CC BY 4.0, de',
  },
  creditStep: { en: 'STEP Bible', es: 'STEP Bible' },
  basicMeaning: { en: 'Basic meaning', es: 'Sentido básico' },
} as const;

export function readerLabels(lang: Lang, base: { title: string; readAll: string; fold: string; readTranslation?: string; note?: string }): WordReaderLabels {
  const out = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, pick(v, lang)])) as Record<keyof typeof L, string>;
  return { ...out, readTranslation: 'World English Bible', ...base };
}
