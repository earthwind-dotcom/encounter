/**
 * One-off (2026-12-11): give every content file its `published` and `updated` dates, from git.
 *
 * Railway builds have no git history, so the dates live in the files themselves (src/lib/schemas.ts
 * requires them, check:content fails without them). This script ran once to backfill them; after
 * that, writers set `published` on a new file and bump `updated` when they change what a page means
 * (CONTRIBUTING.md). Kept for the record and in case a file ever needs its history read again.
 *
 *   node scripts/backfill-content-dates.mts            fill files that have no dates yet
 *   node scripts/backfill-content-dates.mts --force    recompute every file's dates from git
 *   node scripts/backfill-content-dates.mts --dry      print what it would write
 *
 * published = the first commit that added the file (following renames).
 * updated   = the last commit that changed what the page says: its body or a frontmatter field a
 *             reader sees. Commits that only touch bookkeeping (source_hash, status, the review
 *             ledger, order, numbers; the list in src/lib/source-hash.ts) or whitespace don't count.
 * A translation's dates are its own file's, not its English original's.
 *
 * Library articles (content/library/<section>/<slug>.html) were one file, content/library.json,
 * until 2026-12-11; their history is read from that file by article id first, so the split didn't
 * reset every article's dates.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { sourceHash } from '../src/lib/source-hash.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const force = process.argv.includes('--force');
const dry = process.argv.includes('--dry');
const MD_DIRS = ['course', 'study', 'questions', 'practices', 'words', 'follow', 'leaders', 'about'];

const git = (...args: string[]) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
const show = (rev: string, file: string): string | null => {
  try {
    return git('show', `${rev}:${file}`);
  } catch {
    return null;
  }
};

interface Version { hash?: string; date: string; meaning: string }

/**
 * Sweeps that rewrote many files' markup without changing what any page says. Their commits still
 * count as the moment a file was added, but never as an update.
 *   a6871f6  reading lists moved to bibliography ids (the same works, now from one register)
 */
const MECHANICAL = new Set(['a6871f6']);
const mechanical = (hash = '') => [...MECHANICAL].some((h) => hash.startsWith(h));

/** Every commit that touched the file (renames followed), oldest first, with the file's text then. */
function history(file: string, meaning: (raw: string) => string): Version[] {
  const out = git('log', '--follow', '--format=@@%H %as', '--name-only', '--', file).trim();
  const versions: Version[] = [];
  for (const block of out.split('@@').filter(Boolean)) {
    const [head, ...names] = block.trim().split('\n').filter(Boolean);
    const [hash, date] = head.split(' ');
    const at = names[names.length - 1] ?? file;
    const raw = show(hash, at);
    if (raw !== null) versions.push({ hash, date, meaning: meaning(raw) });
  }
  return versions.reverse();
}

/** published = the first version; updated = the last version whose meaning differs from the one before. */
function datesOf(versions: Version[]): { published: string; updated: string } | null {
  if (!versions.length) return null;
  let updated = versions[0].date;
  for (let i = 1; i < versions.length; i++) if (versions[i].meaning !== versions[i - 1].meaning && !mechanical(versions[i].hash)) updated = versions[i].date;
  return { published: versions[0].date, updated };
}

const norm = (html: string) => html.replace(/\s+/g, ' ').trim();
const mdMeaning = (raw: string) => {
  try {
    return sourceHash(raw);
  } catch {
    return raw;
  }
};
const libMeaning = (title: unknown, html: string) => JSON.stringify([title, norm(html)]);

/** An article's versions inside content/library.json, before the split. */
function libraryJsonHistory(id: string): Version[] {
  const out = git('log', '--format=%H %as', '--', 'content/library.json').trim();
  const versions: Version[] = [];
  for (const line of out.split('\n').filter(Boolean).reverse()) {
    const [hash, date] = line.split(' ');
    const raw = show(hash, 'content/library.json');
    if (!raw) continue;
    try {
      const lib = JSON.parse(raw) as Record<string, { articles: { id: string; title: unknown; html: string }[] }>;
      const a = Object.values(lib).flatMap((s) => s.articles ?? []).find((x) => x.id === id);
      if (a) versions.push({ date, meaning: libMeaning(a.title, a.html) });
    } catch {
      /* a broken commit of the JSON: skip it */
    }
  }
  return versions;
}

/** Sets `published` and `updated` in the frontmatter, text only: nothing else in the file moves. */
export function withDates(raw: string, published: string, updated: string): string {
  const nl = raw.includes('\r\n') ? '\r\n' : '\n';
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!m) throw new Error('no frontmatter');
  const lines = m[1].split(/\r?\n/).filter((l) => !/^(published|updated):/.test(l));
  // Before source_hash when there is one, so the translation stamp stays last.
  const at = lines.findIndex((l) => /^source_hash:/.test(l));
  lines.splice(at < 0 ? lines.length : at, 0, `published: ${published}`, `updated: ${updated}`);
  return `---${nl}${lines.join(nl)}${nl}---${m[2]}${raw.slice(m[0].length)}`;
}

const files: { file: string; kind: 'md' | 'library' }[] = [];
for (const d of MD_DIRS) for (const f of readdirSync(path.join(ROOT, 'content', d)).filter((x) => x.endsWith('.md')).sort()) files.push({ file: `content/${d}/${f}`, kind: 'md' });
const libRoot = path.join(ROOT, 'content', 'library');
for (const s of readdirSync(libRoot).filter((x) => statSync(path.join(libRoot, x)).isDirectory()).sort())
  for (const f of readdirSync(path.join(libRoot, s)).filter((x) => x.endsWith('.html')).sort()) files.push({ file: `content/library/${s}/${f}`, kind: 'library' });

let written = 0;
for (const { file, kind } of files) {
  const raw = readFileSync(path.join(ROOT, file), 'utf8');
  const { data } = matter(raw);
  if (!force && data.published && data.updated) continue;
  let versions: Version[];
  if (kind === 'md') versions = history(file, mdMeaning);
  else {
    const fileVersions = history(file, (r) => {
      const p = matter(r);
      return libMeaning(p.data.title, p.content);
    });
    versions = [...libraryJsonHistory(String(data.id)), ...fileVersions];
  }
  const dates = datesOf(versions);
  if (!dates) {
    console.log(`skip  ${file}  (not in git yet: set published and updated by hand)`);
    continue;
  }
  console.log(`${dates.published}  ${dates.updated}  ${file}`);
  if (!dry) writeFileSync(path.join(ROOT, file), withDates(raw, dates.published, dates.updated));
  written++;
}
console.log(`\n${dry ? 'would write' : 'wrote'} dates in ${written} of ${files.length} files.`);
