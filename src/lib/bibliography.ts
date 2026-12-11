import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Lang } from './i18n';
import { BibliographySchema, parseContent } from './schemas';

/**
 * One bibliography for the whole site (F8, F241). content/bibliography.json holds every work any
 * page cites, once, under a stable key. The structured lists (a Hard Question's `reading:`, a
 * practice's or word family's `sources:`) refer to works by key:
 *
 *   reading:
 *     - ref: ehrman-2012-did-jesus-exist
 *       note: "Written by an agnostic historian, against the idea that Jesus never lived."
 *
 * and the citation line is built here, so a fix to a book's details is made once for EN, ES and
 * PT. The prose lists (course "Sources.", lesson "To go further", Library apparatus) still carry
 * their own text for now; tests/bibliography.test.ts checks that every title they italicize is a
 * work registered here. Never add a work that no page cites, and never add a detail (publisher,
 * year) that you have not checked: leave it out and say so in `notes`.
 */

export interface BibEntry {
  /** The stable key pages cite (`ref:`). Named `id` so secret scanners don't read `"key": "…"` as an API key. */
  id: string;
  /** As the pages print it ("Scot McKnight and Laura Barringer", "Wayne Grudem, ed."). Absent for anonymous texts and reference works. */
  author?: string;
  title: string;
  year?: string;
  publisher?: string;
  /** A number ("2" renders "2nd ed."), or "rev". */
  edition?: string;
  series?: string;
  volume?: string;
  volumeTitle?: string;
  /** "ed. Brian Kolodiejchuk", "trans. A. G. Hebert". */
  contributors?: string;
  /** Year of the original-language edition when the cited one is a translation. */
  originalYear?: string;
  type?: 'book' | 'article' | 'primary' | 'reference' | 'statement';
  journal?: string;
  pages?: string;
  /** Other titles the pages italicize for this work (short titles, translated titles). */
  aliases?: string[];
  /** A translated title or author name a language uses; `original` is the title shown in brackets. */
  localized?: Partial<Record<Lang, { author?: string; title?: string; original?: string }>>;
  /** For editors, never rendered: variants seen, what is missing, why. */
  notes?: string;
}

/** A reading-list item in frontmatter: a key and an optional note in the page's language. Plain strings are for non-book credits only. */
export type CiteItem = string | { ref: string; note?: string };

let cached: BibEntry[] | null = null;
export function getBibliography(): BibEntry[] {
  if (!cached) cached = parseContent(BibliographySchema, JSON.parse(readFileSync(path.join(process.cwd(), 'content', 'bibliography.json'), 'utf8')), 'content/bibliography.json');
  return cached;
}

let byKey: Map<string, BibEntry> | null = null;
export function bibEntry(key: string): BibEntry | undefined {
  if (!byKey) byKey = new Map(getBibliography().map((e) => [e.id, e]));
  return byKey.get(key);
}

const AND: Record<Lang, string> = { en: ' and ', es: ' y ', pt: ' e ' };
const OTHERS: Record<Lang, string> = { en: ' and others', es: ' y otros', pt: ' e outros' };
const TRANSLATION: Record<Lang, string> = { en: 'English translation', es: 'traducción al inglés', pt: 'tradução para o inglês' };

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}

export function editionLabel(edition: string, lang: Lang): string {
  if (edition === 'rev') return lang === 'en' ? 'rev. ed.' : 'ed. rev.';
  const n = Number(edition);
  return lang === 'en' ? `${ordinal(n)} ed.` : `${n}.ª ed.`;
}

function authorFor(e: BibEntry, lang: Lang): string {
  const own = e.localized?.[lang]?.author;
  if (own) return own;
  if (!e.author || lang === 'en') return e.author ?? '';
  return e.author.replace(/ and others$/, OTHERS[lang]).replace(/ and /g, AND[lang]);
}

function volumePart(v: string): string {
  if (/^\d+$/.test(v)) return `, vol. ${v}`;
  if (/^\d+–\d+$/.test(v)) return `, vols. ${v}`;
  return `, ${v}`;
}

/** The citation for a work, as Markdown, without the closing full stop. */
export function formatCitation(e: BibEntry, lang: Lang): string {
  const author = authorFor(e, lang);
  const lead = author ? `${author}, ` : '';
  if (e.type === 'statement') return `"${e.title}"${e.year ? ` (${e.year})` : ''}`;
  if (e.type === 'article') {
    const vol = e.volume ? ` ${e.volume}` : '';
    return `${lead}"${e.title}," *${e.journal}*${vol}${e.year ? ` (${e.year})` : ''}${e.pages ? `: ${e.pages}` : ''}`;
  }
  const contributors = e.contributors && lang !== 'en' ? e.contributors.replace(/\btrans\./g, 'trad.') : e.contributors;
  const loc = e.localized?.[lang];
  const pub = [e.publisher, e.year].filter(Boolean).join(', ');
  const orig = e.originalYear ? `${e.originalYear}; ${TRANSLATION[lang]}, ` : '';
  if (loc?.title) {
    const inside = [loc.original ?? e.title, contributors, pub].filter(Boolean).join(', ');
    return `${lead}*${loc.title}* (${orig}${inside})`;
  }
  let s = `${lead}*${e.title}*`;
  if (e.volume) s += volumePart(e.volume) + (e.volumeTitle ? `: *${e.volumeTitle}*` : '');
  if (e.series) s += `, ${e.series}`;
  if (e.edition) s += `, ${editionLabel(e.edition, lang)}`;
  if (contributors) s += `, ${contributors}`;
  if (pub) s += ` (${orig}${pub})`;
  return s;
}

/**
 * A reading-list item as one Markdown line. A note that starts in lower case continues the
 * sentence ("…(Eerdmans, 1998), on flesh and Spirit in Paul."); otherwise it follows a full stop.
 * Throws on an unknown key so a typo can't ship (the test suite reads every page).
 */
export function citeLine(item: CiteItem, lang: Lang): string {
  if (typeof item === 'string') return item;
  const e = bibEntry(item.ref);
  if (!e) throw new Error(`Unknown bibliography key "${item.ref}" (content/bibliography.json)`);
  const base = formatCitation(e, lang);
  const note = item.note?.trim();
  if (!note) return `${base}.`;
  return /^\p{Ll}/u.test(note) ? `${base}, ${note}` : `${base}. ${note}`;
}

export const citeLines = (items: unknown, lang: Lang): string[] => (Array.isArray(items) ? (items as CiteItem[]).map((i) => citeLine(i, lang)) : []);

/** The registered works a reading list cites, in order (plain-string credits are skipped). For structured data. */
export const citedWorks = (items: unknown): BibEntry[] =>
  Array.isArray(items)
    ? (items as CiteItem[]).flatMap((i) => (typeof i === 'object' && i && bibEntry(i.ref) ? [bibEntry(i.ref)!] : []))
    : [];

/** Every title a page may italicize for this work: its title, volume title, aliases and translated titles. */
export function titlesOf(e: BibEntry): string[] {
  const out = [e.title, e.volumeTitle, e.journal, ...(e.aliases ?? []), ...Object.values(e.localized ?? {}).map((l) => l?.title)];
  return out.filter((x): x is string => Boolean(x));
}
