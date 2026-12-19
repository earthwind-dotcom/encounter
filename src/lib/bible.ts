import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { bookCode, bookName, bookKey, fold, FULL_NAMES } from './bible-books';

/**
 * The World English Bible (public domain), one JSON file per book in content/bible/web, built by
 * scripts/build-bible.mts. Sessions name their passages in plain text ("Mark 14:53–65 and
 * 15:1–15"); `parseRefs` finds the references and `getPassage` reads the verses.
 */
export interface PassageRef {
  /** As written: the book name the text used, then the range ("Marcos 4:35–41"). */
  label: string;
  /** The range alone ("4:35–41", "23", "1–16"), for a label in another language. */
  range: string;
  book: string;
  /** Inclusive range, chapter and verse. */
  from: [number, number];
  to: [number, number];
}

/**
 * A book name: an optional 1/2/3, an optional "São"/"San"/"St.", one capitalized word in any
 * script (Éxodo, Gênesis, João), and optionally "of/de los/dos …" for the two-word names (Song of
 * Songs, Cântico dos Cânticos). Then a chapter, with verses or without ("Salmo 23", "Marcos
 * 1-16").
 */
const NAME = String.raw`(?:[123]\s?)?(?:(?:São|San|Santo|St\.?|Saint)\s)?\p{Lu}\p{Ll}+\.?(?:\s(?:of|de\slos|de|dos|das|do)\s\p{L}\p{Ll}+)?`;
const BOOK_RE = new RegExp(String.raw`(${NAME})\s(\d+)(?::(\d+)(?:[–-](?:(\d+):)?(\d+))?|(?:[–-](\d+)(?!:))?(?![.:]?\d))`, 'gu');
// A bare "15:1–15" after a book reference continues in the same book.
const BARE_RE = /(?<![\d:])(\d+):(\d+)(?:[–-](?:(\d+):)?(\d+))?/g;
/** Chapter-only references run to the chapter's last verse; getPassage clamps this. */
const END = 999;

/** The book a matched name means. "Carta de Juan" misses, so its last word is tried too. */
function resolve(name: string): { code: string; name: string; skip: number } | null {
  const code = bookCode(name);
  if (code) return { code, name, skip: 0 };
  const tail = name.match(/\s(?:of|los|de|dos|das|do)\s(\p{L}+\.?)$/u);
  const c2 = tail ? bookCode(tail[1]) : undefined;
  return c2 && tail ? { code: c2, name: tail[1], skip: name.length - tail[1].length } : null;
}

export function parseRefs(text: string): PassageRef[] {
  const out: PassageRef[] = [];
  const seen = new Set<string>();
  let lastBook: { code: string; name: string; end: number } | null = null;
  const found: { index: number; end: number; book?: { code: string; name: string }; m: RegExpExecArray }[] = [];
  for (const m of text.matchAll(BOOK_RE)) {
    const book = resolve(m[1]);
    if (book) found.push({ index: m.index! + book.skip, end: m.index! + m[0].length, book, m: m as RegExpExecArray });
  }
  for (const m of text.matchAll(BARE_RE)) {
    if (!found.some((f) => m.index! >= f.index && m.index! < f.end)) found.push({ index: m.index!, end: m.index! + m[0].length, m: m as RegExpExecArray });
  }
  found.sort((a, b) => a.index - b.index);
  for (const f of found) {
    let name: string, code: string, ch: string, v: string | undefined, ch2: string | undefined, v2: string | undefined, chEnd: string | undefined;
    if (f.book) {
      [, , ch, v, ch2, v2, chEnd] = f.m as unknown as string[];
      ({ code, name } = f.book);
    } else {
      if (!lastBook) continue;
      [, ch, v, ch2, v2] = f.m as unknown as string[];
      ({ code, name } = lastBook);
    }
    lastBook = { code, name, end: f.end };
    let from: [number, number], to: [number, number], range: string;
    if (v) {
      from = [+ch, +v];
      to = v2 ? [ch2 ? +ch2 : +ch, +v2] : from;
      range = `${ch}:${v}${v2 ? `–${ch2 ? `${ch2}:` : ''}${v2}` : ''}`;
    } else {
      from = [+ch, 1];
      to = [chEnd ? +chEnd : +ch, END];
      range = chEnd ? `${ch}–${chEnd}` : ch;
    }
    const label = `${name.replace(/\.$/, '')} ${range}`;
    if (!seen.has(label)) {
      seen.add(label);
      out.push({ label, range, book: code, from, to });
    }
  }
  return out;
}

/** A reference's label with the book named in the reader's language ("Marcos 4:35–41"). */
export const refLabel = (ref: PassageRef, lang: string) => `${bookName(ref.book, lang)} ${ref.range}`;

/** A reference written in any language, rewritten for the reader ("Mark 2:1–12" → "Marcos 2:1–12"). */
export function localizeRef(text: string, lang: string): string {
  const [r] = parseRefs(text);
  return r ? refLabel(r, lang) : text;
}

const cache = new Map<string, Record<string, Record<string, string>>>();
function book(code: string) {
  if (!cache.has(code)) {
    const file = path.join(process.cwd(), 'content/bible/web', `${code}.json`);
    if (!existsSync(file)) return null;
    cache.set(code, JSON.parse(readFileSync(file, 'utf8')));
  }
  return cache.get(code)!;
}

export interface Verse {
  chapter: number;
  verse: number;
  text: string;
}

export function getPassage(ref: PassageRef, max = 80): Verse[] {
  const b = book(ref.book);
  if (!b) return [];
  const out: Verse[] = [];
  for (let c = ref.from[0]; c <= ref.to[0]; c++) {
    const chapter = b[String(c)];
    if (!chapter) break;
    const first = c === ref.from[0] ? ref.from[1] : 1;
    const lastInChapter = Math.max(...Object.keys(chapter).map(Number));
    const last = c === ref.to[0] ? Math.min(ref.to[1], lastInChapter) : lastInChapter;
    for (let v = first; v <= last && out.length < max; v++) if (chapter[String(v)]) out.push({ chapter: c, verse: v, text: chapter[String(v)] });
  }
  return out;
}

/** One passage short enough to study closely (60 verses at most), as the notebook names it. Null for anything else. */
export function studyPassage(text: string): string | null {
  const refs = parseRefs(text);
  if (refs.length !== 1 || !refs[0].book) return null;
  const n = getPassage(refs[0], 200).length;
  return n > 0 && n <= 60 ? refs[0].label : null;
}

export type PassageProblem =
  | { kind: 'format' }
  | { kind: 'book'; asked: string; suggestion: string | null }
  | { kind: 'chapter'; book: string; chapters: number }
  | { kind: 'verse'; book: string; chapter: number; verses: number };

const lev = (a: string, b: string) => {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
};

/**
 * Why a passage couldn't be opened, so the word study can say something specific: a book it
 * doesn't know (with the nearest name), a chapter past the end of the book, or a verse past the end
 * of the chapter. Null when the reference looks fine.
 */
export function diagnosePassage(text: string, lang = 'en'): PassageProblem | null {
  const m = text.trim().match(/^((?:[123]\s*)?\p{L}[\p{L}. ]*?)\s*(\d+)(?::(\d+))?/u);
  if (!m) return { kind: 'format' };
  const asked = m[1].trim().replace(/^([123])\s*/, '$1 ').replace(/\s+/g, ' ');
  const code = bookCode(asked);
  if (!code) {
    const key = fold(bookKey(asked));
    let best: (typeof FULL_NAMES)[number] | null = null;
    let score = Infinity;
    for (const f of FULL_NAMES) {
      const d = lev(key, f.key);
      if (d < score) [best, score] = [f, d];
    }
    const close = best && score <= Math.max(2, Math.floor(best.key.length / 3));
    return { kind: 'book', asked, suggestion: close ? bookName(best!.code, lang) : null };
  }
  const b = book(code);
  if (!b) return { kind: 'format' };
  const name = bookName(code, lang);
  const chapters = Object.keys(b).length;
  const ch = Number(m[2]);
  if (ch < 1 || ch > chapters) return { kind: 'chapter', book: name, chapters };
  if (m[3]) {
    const verses = Object.keys(b[String(ch)]).length;
    const v = Number(m[3]);
    if (v < 1 || v > verses) return { kind: 'verse', book: name, chapter: ch, verses };
  }
  return null;
}
