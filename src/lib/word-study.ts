import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { BOOK_CODES, BOOK_NAMES, isNewTestament } from './bible-books';
import { parseStrong, segmentVerse } from './word-segments';
import type { LexEntry } from './lexicon-senses';
import { LEMMA_MAP } from './lemma-map';

/**
 * Word study over open data, built by scripts/build-word-study.mts (sources and licenses in
 * content/bible/sources.json): the Berean Standard Bible text with each English phrase aligned to
 * its Hebrew or Greek word (public domain), and STEPBible's brief lexicons (CC BY 4.0, credit
 * "STEP Bible" with a link to www.STEPBible.org wherever a definition is shown).
 */
const DIR = path.join(process.cwd(), 'content/bible');
const cache = new Map<string, unknown>();
function load<T>(rel: string): T | null {
  if (!cache.has(rel)) {
    const file = path.join(DIR, rel);
    cache.set(rel, existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);
  }
  return cache.get(rel) as T | null;
}

type Raw = [number, number, number, number, number];
interface WordsFile { forms: ([string, string, number] | [string, string, number, 1])[]; verses: Record<string, Record<string, Raw[]>> }

export interface StudyWord {
  /** English span in the verse text; -1 when the word isn't rendered in English (often an article). */
  start: number;
  end: number;
  english: string;
  /** "G2316", "H7225", or null when the source gives no Strong's number. */
  strong: string | null;
  lang: 'greek' | 'hebrew';
  original: string;
  translit: string;
  parsing: string;
  /** Position in the Hebrew/Greek word order of the verse. */
  order: number;
  /** Biblical Aramaic (Daniel 2:4b-7:28, Ezra 4:8-6:18 and 7:12-26, Jeremiah 10:11). */
  aramaic?: true;
}

export interface StudyVerse {
  book: string;
  chapter: number;
  verse: number;
  text: string;
  words: StudyWord[];
  notes: string[];
}

export function getStudyVerse(book: string, chapter: number, verse: number): StudyVerse | null {
  const text = load<Record<string, Record<string, string>>>(`bsb/${book}.json`)?.[chapter]?.[verse];
  const file = load<WordsFile>(`bsb-words/${book}.json`);
  if (!text || !file) return null;
  const parsing = load<string[]>('parsing.json') ?? [];
  const lang = isNewTestament(book) ? 'greek' : 'hebrew';
  const prefix = lang === 'greek' ? 'G' : 'H';
  const words = (file.verses[chapter]?.[verse] ?? []).map(([start, end, strong, form, order]) => {
    const [original, translit, p, aramaic] = file.forms[form] ?? ['', '', -1];
    const w: StudyWord = {
      start, end, english: start >= 0 ? text.slice(start, end) : '',
      strong: strong ? `${prefix}${strong}` : null, lang, original, translit, parsing: parsing[p] ?? '', order,
    };
    if (aramaic) w.aramaic = true;
    return w;
  });
  return { book, chapter, verse, text, words, notes: getVerseNotes(book, chapter, verse) };
}

export function getVerseNotes(book: string, chapter: number, verse: number): string[] {
  return load<Record<string, string[]>>('bsb-notes.json')?.[`${book} ${chapter}:${verse}`] ?? [];
}

/** Another Strong's number that is a tense of the same verb (see lemma-map.ts). */
export interface VerbForm {
  strong: string;
  lemma: string;
  gloss: string;
  tense: 'aorist' | 'future';
}

export interface LexiconEntry extends LexEntry {
  strong: string;
  lang: 'greek' | 'hebrew';
  /** How many verses use this word, across the whole Bible. */
  verses: number;
  /** The headword Strong's index files it under, when the dictionary headword differs (εἴδω for οἶδα). */
  indexLemma?: string;
  /** This number is a tense of another number's verb (εἶπον, the aorist of λέγω). */
  formOf?: VerbForm;
  /** Tenses of this verb that Strong numbered apart (λέγω: εἶπον, ἐρῶ). */
  forms?: VerbForm[];
  /** Verses using any of the verb's numbers, when it spans several. */
  combined?: number;
}

const concordanceOf = (lang: 'greek' | 'hebrew', n: number) => load<Record<string, number[]>>(`concordance/${lang}.json`)?.[n] ?? [];

function rawEntry(strong: string) {
  const id = parseStrong(strong);
  if (!id) return null;
  const e = load<Record<string, LexEntry>>(`lexicon/${id.lang}.json`)?.[id.n];
  return e ? { id, e, key: `${id.lang === 'greek' ? 'G' : 'H'}${id.n}` } : null;
}

const verbForm = (strong: string, tense: VerbForm['tense']): VerbForm | null => {
  const r = rawEntry(strong);
  return r ? { strong: r.key, lemma: LEMMA_MAP[r.key]?.lemma ?? r.e.lemma, gloss: r.e.gloss, tense } : null;
};

export function getLexiconEntry(strong: string): LexiconEntry | null {
  const r = rawEntry(strong);
  if (!r) return null;
  const { id, e, key } = r;
  const out: LexiconEntry = { ...e, strong: key, lang: id.lang, verses: concordanceOf(id.lang, id.n).length };
  const fix = LEMMA_MAP[key];
  if (!fix) return out;
  if (fix.lemma && fix.lemma !== e.lemma) Object.assign(out, { indexLemma: e.lemma, lemma: fix.lemma, translit: fix.translit ?? e.translit });
  const formOf = fix.formOf && verbForm(fix.formOf.strong, fix.formOf.tense);
  if (formOf) out.formOf = formOf;
  const forms = (fix.forms ?? []).map((f) => verbForm(f.strong, f.tense)).filter((f): f is VerbForm => !!f);
  if (forms.length) out.forms = forms;
  // One verb across several numbers: the head verb and all its numbered tenses.
  const head = formOf ? formOf.strong : key;
  const family = [head, ...(LEMMA_MAP[head]?.forms ?? []).map((f) => f.strong)];
  if (family.length > 1) {
    const all = new Set(family.flatMap((s) => { const p = parseStrong(s); return p ? concordanceOf(p.lang, p.n) : []; }));
    out.combined = all.size;
  }
  return out;
}

export interface Occurrence {
  book: string;
  chapter: number;
  verse: number;
  label: string;
}

const decode = (key: number): Occurrence => {
  const book = BOOK_CODES[Math.floor(key / 1e6) - 1];
  const chapter = Math.floor(key / 1e3) % 1e3;
  const verse = key % 1e3;
  return { book, chapter, verse, label: `${BOOK_NAMES[BOOK_CODES.indexOf(book)]} ${chapter}:${verse}` };
};

/** Every verse that uses a word, in canonical order, a page at a time. */
export function getOccurrences(strong: string, { offset = 0, limit = 50 } = {}): { total: number; refs: Occurrence[] } {
  const id = parseStrong(strong);
  const keys = id ? load<Record<string, number[]>>(`concordance/${id.lang}.json`)?.[id.n] ?? [] : [];
  return { total: keys.length, refs: keys.slice(offset, offset + limit).map(decode) };
}

/**
 * How many verses use a word in each book, in canonical order, books without it left out (F26): the
 * per-book chart in the word panel and on word-family pages. From the same concordance as the count.
 */
export function getBookCounts(strong: string): [book: string, verses: number][] {
  const id = parseStrong(strong);
  const keys = id ? load<Record<string, number[]>>(`concordance/${id.lang}.json`)?.[id.n] ?? [] : [];
  const counts = new Map<number, number>();
  for (const k of keys) {
    const b = Math.floor(k / 1e6) - 1;
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => a[0] - b[0]).map(([b, n]) => [BOOK_CODES[b], n]);
}

// ---------------------------------------------------------------- reader and panel shapes

/** One original word, as the reader's panel shows it. */
export interface ReaderWord {
  english: string;
  strong: string | null;
  original: string;
  translit: string;
  parsing: string;
  aramaic?: true;
}

export interface ReaderVerse {
  chapter: number;
  verse: number;
  /** The verse cut into runs; `w` lists indexes into `words` for a tappable run. */
  segments: { t: string; w?: number[] }[];
  words: ReaderWord[];
  /** The BSB's translation and manuscript notes on this verse, when it has any. */
  notes?: string[];
}

/** A passage ready for the tap-a-word reader, from a parsed reference. */
export function getReaderVerses(ref: { book: string; from: [number, number]; to: [number, number] }, max = 80): ReaderVerse[] {
  const out: ReaderVerse[] = [];
  const text = load<Record<string, Record<string, string>>>(`bsb/${ref.book}.json`);
  if (!text) return out;
  for (let c = ref.from[0]; c <= ref.to[0] && out.length < max; c++) {
    const chapter = text[c];
    if (!chapter) break;
    const first = c === ref.from[0] ? ref.from[1] : 1;
    const lastInChapter = Math.max(...Object.keys(chapter).map(Number));
    const last = c === ref.to[0] ? Math.min(ref.to[1], lastInChapter) : lastInChapter;
    for (let v = first; v <= last && out.length < max; v++) {
      const sv = getStudyVerse(ref.book, c, v);
      if (!sv) continue;
      out.push({
        chapter: c,
        verse: v,
        segments: segmentVerse(sv.text, sv.words).map((s) => (s.words.length ? { t: s.text, w: s.words } : { t: s.text })),
        words: sv.words.map(({ english, strong, original, translit, parsing, aramaic }) => ({ english, strong, original, translit, parsing, ...(aramaic ? { aramaic } : {}) })),
        ...(sv.notes.length ? { notes: sv.notes } : {}),
      });
    }
  }
  return out;
}

export interface WordUse extends Occurrence {
  text: string;
  /** English spans in `text` that render this word. */
  marks: [number, number][];
}

/** Verses that use a word, each with its text and the English that renders the word marked. */
export function getWordUses(strong: string, { book, offset = 0, limit = 20 }: { book?: string; offset?: number; limit?: number } = {}) {
  const id = parseStrong(strong);
  const all = id ? load<Record<string, number[]>>(`concordance/${id.lang}.json`)?.[id.n] ?? [] : [];
  const keys = book ? all.filter((k) => BOOK_CODES[Math.floor(k / 1e6) - 1] === book) : all;
  const norm = id ? `${id.lang === 'greek' ? 'G' : 'H'}${id.n}` : '';
  const uses: WordUse[] = keys.slice(offset, offset + limit).map((k) => {
    const o = decode(k);
    const sv = getStudyVerse(o.book, o.chapter, o.verse);
    const marks = (sv?.words ?? []).filter((w) => w.strong === norm && w.start >= 0).map((w) => [w.start, w.end] as [number, number]);
    return { ...o, text: sv?.text ?? '', marks: [...new Map(marks.map((m) => [m.join(':'), m])).values()] };
  });
  return { total: keys.length, all: all.length, uses };
}
