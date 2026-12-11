import 'server-only';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { readContentFile } from './frontmatter';
import { WordFamilyMeta } from './schemas';
import { parseRefs } from './bible';
import { getLexiconEntry, getStudyVerse, type LexiconEntry } from './word-study';
import type { Lang } from './i18n';
import { citedWorks, citeLines, type BibEntry } from './bibliography';
import { parseReviews, type Review } from './reviews';

/**
 * Word families: short pages on a Greek or Hebrew word family, with live counts and verses from the
 * word-study data. Grew out of the word studies in Irwin's Life Pacific coursework (sarx in
 * Galatians 5, 2017; the dikaiosyne project in Romans, 2020; splanchnizomai in Luke 15, 2018),
 * written fresh. content/words/<slug>.md, <slug>.<lang>.md beside it once translated. Public.
 */
const DIR = path.join(process.cwd(), 'content', 'words');

export interface FamilyWord { strong: string; note: string }
export interface FamilyVerse { ref: string; strong: string }

export interface WordFamily {
  slug: string;
  order: number;
  title: string;
  short: string;
  words: FamilyWord[];
  verses: FamilyVerse[];
  sources: string[];
  /** The works in `sources`, as content/bibliography.json records them (for the Article's citations). */
  works: BibEntry[];
  body: string;
  lang: Lang;
  translated: boolean;
  /** True when this is a translation and its English changed after it was stamped (F240). */
  stale: boolean;
  /** The review ledger (src/lib/reviews.ts). */
  reviews: Review[];
  /** YYYY-MM-DD: when this file (in this language) first went up, and when its meaning last changed. */
  published: string;
  updated: string;
}

function read(file: string, slug: string, lang: Lang, translated: boolean): WordFamily {
  const { data, content, stale } = readContentFile(file, WordFamilyMeta);
  return {
    slug,
    order: Number(data.order ?? 99),
    title: String(data.title),
    short: String(data.short ?? '').trim(),
    words: data.words,
    verses: data.verses,
    sources: citeLines(data.sources, lang),
    works: citedWorks(data.sources),
    body: content.trim(),
    lang,
    translated,
    stale,
    reviews: parseReviews(data.reviews),
    published: data.published,
    updated: data.updated,
  };
}

export const getFamilies = cache((lang: Lang = 'en'): WordFamily[] => {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => /^[a-z0-9-]+\.md$/.test(f))
    .map((f) => {
      const slug = f.replace(/\.md$/, '');
      const localized = path.join(DIR, `${slug}.${lang}.md`);
      return lang !== 'en' && existsSync(localized) ? read(localized, slug, lang, true) : read(path.join(DIR, f), slug, 'en', lang === 'en');
    })
    .sort((a, b) => a.order - b.order);
});

export const getFamily = (slug: string, lang: Lang = 'en') => getFamilies(lang).find((f) => f.slug === slug) ?? null;

/** The family a word belongs to (by Strong's number), so the tap-a-word panel can point to it. */
export const familyOf = (strong: string): string | null => getFamilies('en').find((f) => f.words.some((w) => w.strong === strong))?.slug ?? null;

/** A family word with its dictionary entry (lemma, transliteration, how many verses use it). */
export const familyWords = (f: WordFamily): (FamilyWord & { entry: LexiconEntry })[] =>
  f.words.flatMap((w) => {
    const entry = getLexiconEntry(w.strong);
    return entry ? [{ ...w, entry }] : [];
  });

export interface MarkedVerse { ref: string; text: string; marks: [number, number][]; studyHref: string }

/** A key verse in the Berean Standard Bible, with the family word marked. Null if it isn't found. */
export function markedVerse(v: FamilyVerse): MarkedVerse | null {
  const r = parseRefs(v.ref)[0];
  if (!r) return null;
  const sv = getStudyVerse(r.book, r.from[0], r.from[1]);
  if (!sv) return null;
  const marks = sv.words.filter((w) => w.strong === v.strong && w.start >= 0).map((w) => [w.start, w.end] as [number, number]);
  const uniq = [...new Map(marks.map((m) => [m.join(':'), m])).values()].sort((a, b) => a[0] - b[0]);
  return { ref: v.ref, text: sv.text, marks: uniq, studyHref: `/study/words?ref=${encodeURIComponent(v.ref)}` };
}
