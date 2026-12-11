import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { Lang } from './i18n';
import { parseReviews } from './reviews';
import { sourceHash } from './source-hash';
import { libraryText } from './content';
import { pathwayHref } from './routes';

/**
 * The content desk (F243): one row per content item, read straight from content/, so an admin
 * can see at a glance what needs a translator, a reviewer or a look at a suggestion.
 *
 * Each language cell reuses the staleness hash from F240 (src/lib/source-hash.ts): a twin is
 * current when its recorded `source_hash` matches its English, stale when the English changed
 * since, unstamped when it never recorded one. Library articles carry every language in one HTML
 * file, so their cells are only present or missing.
 *
 * Last commit dates are left out on purpose: production builds don't have the git history, and
 * a date that shows in development and vanishes on the live site would mislead.
 *
 * Pure (node:fs, gray-matter): the page and the tests share it. `root` is the repo root.
 */

export const DESK_KINDS = ['session', 'lesson', 'question', 'practice', 'word', 'follow', 'leader', 'guide', 'about', 'library'] as const;
export type DeskKind = (typeof DESK_KINDS)[number];

/** present = current translation (or English itself); inline = present in a multi-language file. */
export type CellState = 'present' | 'stale' | 'unstamped' | 'missing';

export interface DeskRow {
  /** Stable id: the English file's path from the repo root. */
  file: string;
  kind: DeskKind;
  title: string;
  /** The page's address, without a language prefix (the same form suggestions store). */
  href: string;
  langs: Record<Lang, CellState>;
  /** Whether this item keeps its translations in separate .es/.pt files (and so can go stale). */
  twins: boolean;
  /** People's reviews in the ledger (F237), newest first. */
  reviews: { who: string; role: string; date: string }[];
  /** English words. */
  words: number;
  /** Open ("new") suggestions on this page, filled in by `withSuggestions`. */
  suggestions: number;
}

export const DESK_NEEDS = ['missing', 'stale', 'unreviewed', 'suggested'] as const;
export type DeskNeed = (typeof DESK_NEEDS)[number];

const MD_KINDS: { dir: string; kind: (slug: string, data: Record<string, unknown>) => DeskKind | null; href: (slug: string, data: Record<string, unknown>) => string }[] = [
  {
    dir: 'course',
    kind: (s) => (/^session-\d+$/.test(s) ? 'session' : 'guide'),
    href: (s) => (/^session-\d+$/.test(s) ? `/course/${Number(s.slice(8))}` : `/facilitate/${s}`),
  },
  { dir: 'study', kind: (s) => (/^lesson-\d+$/.test(s) ? 'lesson' : null), href: (s) => `/study/${Number(s.slice(7))}` },
  { dir: 'questions', kind: () => 'question', href: (s) => `/questions/${s}` },
  { dir: 'practices', kind: () => 'practice', href: (s) => `/practices/${s}` },
  { dir: 'words', kind: () => 'word', href: (s) => `/study/families/${s}` },
  { dir: 'follow', kind: () => 'follow', href: (s, d) => (d.track === 'first-weeks' ? `/follow/first-weeks/${s}` : `/follow/${s}`) },
  { dir: 'leaders', kind: () => 'leader', href: (s) => `/facilitate/first-night/${s}` },
  { dir: 'about', kind: () => 'about', href: (s) => `/about/${s}` },
];

/** Library sections and where their articles are served. The colophon became the About pages. */
const LIBRARY_HREF: Record<string, (slug: string) => string> = {
  reflections: (s) => `/library/reflections/${s}`,
  roots: (s) => `/library/roots/${s}`,
  provenance: (s) => `/library/provenance/${s}`,
  wonder: (s) => `/library/wonder/${s}`,
  encounter: pathwayHref,
};

/** Words in Markdown or HTML: tags, code fences and Markdown punctuation removed. */
export function countWords(text: string): number {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/[#>*_`[\]()|-]/g, ' ')
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

const ledger = (v: unknown) => parseReviews(v).map(({ who, role, date }) => ({ who, role, date }));

/** The state of a twin file beside its English, by the F240 hash. */
export function cellFor(twinFile: string, enRaw: string): CellState {
  if (!existsSync(twinFile)) return 'missing';
  const recorded = matter(readFileSync(twinFile, 'utf8')).data.source_hash;
  if (typeof recorded !== 'string' || !recorded) return 'unstamped';
  return recorded === sourceHash(enRaw) ? 'present' : 'stale';
}

/** Every content item under `root`/content, in a stable order (by kind, then file). */
export function buildDesk(root: string): DeskRow[] {
  const content = path.join(root, 'content');
  const rows: DeskRow[] = [];
  for (const m of MD_KINDS) {
    const dir = path.join(content, m.dir);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => /^[a-z0-9-]+\.md$/.test(x)).sort()) {
      const slug = f.slice(0, -3);
      const raw = readFileSync(path.join(dir, f), 'utf8');
      const { data, content: body } = matter(raw);
      const kind = m.kind(slug, data);
      if (!kind) continue;
      rows.push({
        file: `content/${m.dir}/${f}`,
        kind,
        title: String(data.title ?? slug),
        href: m.href(slug, data),
        langs: { en: 'present', es: cellFor(path.join(dir, `${slug}.es.md`), raw), pt: cellFor(path.join(dir, `${slug}.pt.md`), raw) },
        twins: true,
        reviews: ledger(data.reviews),
        words: countWords(body),
        suggestions: 0,
      });
    }
  }
  const lib = path.join(content, 'library');
  for (const section of Object.keys(LIBRARY_HREF)) {
    const dir = path.join(lib, section);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => /^[a-z0-9-]+\.html$/.test(x)).sort()) {
      const slug = f.slice(0, -5);
      const { data, content: html } = matter(readFileSync(path.join(dir, f), 'utf8'));
      const langs = Array.isArray(data.langs) ? (data.langs as string[]) : ['en'];
      const title = data.title && typeof data.title === 'object' ? String((data.title as Record<string, unknown>).en ?? slug) : String(data.title ?? slug);
      const has = (l: Lang): CellState => (langs.includes(l) ? 'present' : 'missing');
      rows.push({
        file: `content/library/${section}/${f}`,
        kind: 'library',
        title,
        href: LIBRARY_HREF[section](slug),
        langs: { en: 'present', es: has('es'), pt: has('pt') },
        twins: false,
        reviews: ledger(data.reviews),
        words: countWords(libraryText(html)),
        suggestions: 0,
      });
    }
  }
  const order = (k: DeskKind) => DESK_KINDS.indexOf(k);
  return rows.sort((a, b) => order(a.kind) - order(b.kind) || a.file.localeCompare(b.file, 'en', { numeric: true }));
}

/** Rows with their count of open suggestions, matched by page address. */
export function withSuggestions(rows: DeskRow[], open: { page: string; n: number }[]): DeskRow[] {
  const by = new Map(open.map((o) => [o.page, o.n]));
  return rows.map((r) => ({ ...r, suggestions: by.get(r.href) ?? 0 }));
}

/**
 * Does this row need someone? Spanish is required for everything (the EN+ES rule), so a missing
 * Spanish twin counts; Portuguese only counts when it exists and has fallen behind, because PT is
 * added only where a translator has started it.
 */
export function needs(r: DeskRow, need: DeskNeed): boolean {
  switch (need) {
    case 'missing':
      return r.langs.es === 'missing';
    case 'stale':
      return (['es', 'pt'] as const).some((l) => r.langs[l] === 'stale' || r.langs[l] === 'unstamped');
    case 'unreviewed':
      return r.reviews.length === 0;
    case 'suggested':
      return r.suggestions > 0;
  }
}

export const isDeskNeed = (v: unknown): v is DeskNeed => (DESK_NEEDS as readonly unknown[]).includes(v);
export const isDeskKind = (v: unknown): v is DeskKind => (DESK_KINDS as readonly unknown[]).includes(v);

export function filterDesk(rows: DeskRow[], need?: DeskNeed, kind?: DeskKind): DeskRow[] {
  return rows.filter((r) => (!need || needs(r, need)) && (!kind || r.kind === kind));
}

export function deskCounts(rows: DeskRow[]): Record<DeskNeed, number> & { all: number; ptMissing: number } {
  return {
    all: rows.length,
    missing: rows.filter((r) => needs(r, 'missing')).length,
    stale: rows.filter((r) => needs(r, 'stale')).length,
    unreviewed: rows.filter((r) => needs(r, 'unreviewed')).length,
    suggested: rows.filter((r) => needs(r, 'suggested')).length,
    ptMissing: rows.filter((r) => r.langs.pt === 'missing').length,
  };
}
