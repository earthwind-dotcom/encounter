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
    en: 'Text and word links: Berean Standard Bible (public domain). Definitions: STEPBible lexicons, CC BY 4.0, from',
    es: 'Texto y enlaces de palabras: Berean Standard Bible (dominio público). Definiciones (en inglés): léxicos de STEPBible, CC BY 4.0, de',
    pt: 'Texto e links das palavras: Berean Standard Bible (domínio público). Definições (em inglês): léxicos do STEPBible, CC BY 4.0, de',
  },
  creditStep: { en: 'STEP Bible', es: 'STEP Bible', pt: 'STEP Bible' },
  basicMeaning: { en: 'Basic meaning', es: 'Sentido básico', pt: 'Sentido básico' },
  keysHint: { en: 'Use the arrow keys to move between words, and Enter to open one.', es: 'Usa las flechas para moverte entre palabras y Enter para abrir una.', pt: 'Use as setas para mover entre as palavras e Enter para abrir uma.' },
} as const;

export function readerLabels(lang: Lang, base: { title: string; readAll: string; fold: string; readTranslation?: string; note?: string }): WordReaderLabels {
  const out = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, pick(v, lang)])) as Record<keyof typeof L, string>;
  return { ...out, readTranslation: 'World English Bible', ...base };
}
