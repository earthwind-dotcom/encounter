import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';

/**
 * Translation staleness (F240). Each Spanish or Portuguese twin records, in its frontmatter, the
 * hash of the English it was translated from (`source_hash:`). When the English changes, its hash
 * changes, and the twin is stale until a translator brings it up to date and stamps it again
 * (`npm run i18n:stamp -- content/questions/hell.es.md`).
 *
 * The hash covers the English body and the frontmatter a reader sees, not the bookkeeping fields
 * (status, review ledger, order, numbers, links that check:content already keeps equal), so marking
 * a page reviewed or reordering it doesn't flag every translation as stale.
 *
 * Pure (node:crypto, node:fs, gray-matter): the loaders, scripts and tests share it.
 */

/** Frontmatter keys that aren't prose a translator renders. Every other key counts. */
export const NOT_TRANSLATED = new Set([
  'status',
  'reviews',
  'reviewed',
  'locked',
  'source',
  'source_hash',
  'order',
  'n',
  'unit',
  'minutes',
  'media',
  'sessions',
  'sessionsOptOut',
  'practiceSlug',
  'theme',
  'kind',
  'track',
  'part',
  'move',
  'langs',
  'revised',
  'published',
  'updated',
]);

export const SOURCE_HASH_RE = /^[0-9a-f]{12}$/;
export const TWIN_RE = /^(.+)\.(es|pt)\.md$/;

/** JSON with sorted keys and dates as YYYY-MM-DD, so the same frontmatter always hashes the same. */
function canonical(v: unknown): unknown {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, canonical((v as Record<string, unknown>)[k])]),
    );
  }
  return v;
}

/** The 12-hex-digit hash of an English file's translatable content. */
export function sourceHash(enRaw: string): string {
  // gray-matter caches by input string and hands back the same object: never mutate `data`.
  const { data, content } = matter(enRaw);
  const fm = Object.fromEntries(Object.entries(data).filter(([k]) => !NOT_TRANSLATED.has(k)));
  const body = content.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '').trim();
  return createHash('sha1')
    .update(JSON.stringify(canonical(fm)))
    .update('\n---\n')
    .update(body)
    .digest('hex')
    .slice(0, 12);
}

/** The English original beside a twin (`hell.es.md` → `hell.md`), or null if the file isn't a twin. */
export const englishOf = (twinFile: string): string | null => {
  const m = twinFile.match(TWIN_RE);
  return m ? `${m[1]}.md` : null;
};

export type TwinState = 'current' | 'stale' | 'unstamped';

/** Whether a twin's recorded hash still matches its English. Null when it isn't a twin or has no English. */
export function twinState(twinFile: string, twinData: Record<string, unknown>): TwinState | null {
  const en = englishOf(twinFile);
  if (!en || !existsSync(en)) return null;
  const recorded = twinData.source_hash;
  if (typeof recorded !== 'string' || !recorded) return 'unstamped';
  return recorded === sourceHash(readFileSync(en, 'utf8')) ? 'current' : 'stale';
}

/**
 * The twin's text with `source_hash: <hash>` set in its frontmatter: the line replaced where it
 * exists, added at the end of the frontmatter where it doesn't. Text-only, so nothing else in the
 * file is reformatted.
 */
export function withSourceHash(twinRaw: string, hash: string): string {
  const nl = twinRaw.includes('\r\n') ? '\r\n' : '\n';
  const m = twinRaw.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!m) throw new Error('no frontmatter');
  const lines = m[1].split(/\r?\n/);
  const i = lines.findIndex((l) => /^source_hash:/.test(l));
  if (i >= 0) lines[i] = `source_hash: ${hash}`;
  else lines.push(`source_hash: ${hash}`);
  return `---${nl}${lines.join(nl)}${nl}---${m[2]}${twinRaw.slice(m[0].length)}`;
}
