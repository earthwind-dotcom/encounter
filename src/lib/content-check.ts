import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { z } from 'zod';
import {
  AboutMeta,
  BibliographySchema,
  CourseDocMeta,
  describeIssues,
  FollowMeta,
  LeaderMeta,
  LessonMeta,
  LibraryArticleMeta,
  LibrarySectionsSchema,
  PracticeMeta,
  QuestionMeta,
  RegisterSchema,
  SessionMeta,
  unknownKeys,
  WordFamilyMeta,
} from './schemas.ts';
import { MOVED } from './routes.ts';
import { SOURCE_HASH_RE, sourceHash } from './source-hash.ts';

/**
 * `npm run check:content` (F239): every content file in every language, without a database or a
 * build. Checks
 *   - frontmatter against its zod schema (src/lib/schemas.ts), naming the file, line and field
 *   - twins: an .es/.pt file has an English original and keeps its ids, numbers, notebook fields,
 *     confidence labels, links and steps (its ## sections)
 *   - links: every internal href in frontmatter, Markdown and Library HTML goes to a real page
 *   - sources: every bibliography key exists, every review names a registered reviewer and role
 *   - the house rules a translator can trip on: no em dashes, only the five confidence labels
 *   - dates (F201): every file has `published` and `updated` (YYYY-MM-DD), updated never before
 *     published, neither in the future
 *   - staleness (F240): a twin whose English changed since its `source_hash` was stamped is listed
 *     as a warning, never a failure, so a translator can see what lags without blocking a PR
 * Pure (node:fs, gray-matter, zod), so the CLI and tests/check-content.test.ts share it.
 */

export interface Problem {
  file: string;
  line?: number;
  message: string;
}
export interface Report {
  errors: Problem[];
  /** Not failures: unknown top-level keys, so a new field is visible without breaking a branch. */
  notes: Problem[];
  /** Not failures: translations whose English changed since they were stamped, or never stamped. */
  warnings: Problem[];
  /** Every twin and whether it still matches its English (src/lib/source-hash.ts). */
  twins: { file: string; en: string; state: 'current' | 'stale' | 'unstamped' }[];
  files: number;
}

type Data = Record<string, unknown>;
interface Doc {
  /** Path from the repo root, as printed. */
  file: string;
  dir: string;
  slug: string;
  lang: 'en' | 'es' | 'pt';
  raw: string;
  data: Data;
  body: string;
}

const LANG_RE = /^(.+?)(?:\.(es|pt))?\.md$/;
const MD_DIRS = {
  course: SessionMeta,
  study: LessonMeta,
  questions: QuestionMeta,
  practices: PracticeMeta,
  words: WordFamilyMeta,
  follow: FollowMeta,
  leaders: LeaderMeta,
  about: AboutMeta,
} as const;
type MdDir = keyof typeof MD_DIRS;

const schemaFor = (dir: MdDir, slug: string): z.ZodType => (dir === 'course' && !/^session-\d+$/.test(slug) ? CourseDocMeta : MD_DIRS[dir]);

/** The line of a top-level frontmatter key, so a message can point at it. */
function lineOf(raw: string, key: string | undefined): number | undefined {
  if (!key) return undefined;
  const lines = raw.split('\n');
  const i = lines.findIndex((l) => l.startsWith(`${key}:`));
  return i < 0 ? undefined : i + 1;
}
/** The line of the first occurrence of `needle` in the file. */
function lineAt(raw: string, index: number): number {
  return raw.slice(0, index).split('\n').length;
}

function readDocs(root: string, dir: MdDir): Doc[] {
  const abs = path.join(root, 'content', dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const m = f.match(LANG_RE)!;
      const raw = readFileSync(path.join(abs, f), 'utf8');
      const { data, content } = matter(raw);
      return { file: `content/${dir}/${f}`, dir, slug: m[1], lang: (m[2] ?? 'en') as Doc['lang'], raw, data: data as Data, body: content };
    });
}

/** Markdown with code spans and fenced blocks removed, so examples don't count as links or steps. */
const prose = (md: string) => md.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
const steps = (md: string) => (prose(md).match(/^## /gm) ?? []).length;

interface LibraryDoc {
  file: string;
  section: string;
  slug: string;
  raw: string;
  data: Data;
  html: string;
}

function readLibrary(root: string, errors: Problem[]): { sections: string[]; docs: LibraryDoc[] } {
  const base = path.join(root, 'content', 'library');
  const sectionsFile = 'content/library/sections.json';
  if (!existsSync(base)) return { sections: [], docs: [] };
  let sections: string[] = [];
  try {
    const r = LibrarySectionsSchema.safeParse(JSON.parse(readFileSync(path.join(root, sectionsFile), 'utf8')));
    if (r.success) sections = r.data.map((s) => s.id);
    else for (const m of describeIssues(r.error)) errors.push({ file: sectionsFile, message: m });
  } catch (e) {
    errors.push({ file: sectionsFile, message: `isn't valid JSON: ${(e as Error).message}` });
  }
  const docs: LibraryDoc[] = [];
  for (const d of readdirSync(base).filter((x) => statSync(path.join(base, x)).isDirectory())) {
    if (!sections.includes(d)) errors.push({ file: `content/library/${d}/`, message: `folder "${d}" isn't listed in ${sectionsFile}` });
    for (const f of readdirSync(path.join(base, d)).filter((x) => x.endsWith('.html')).sort()) {
      const raw = readFileSync(path.join(base, d, f), 'utf8');
      const { data, content } = matter(raw);
      docs.push({ file: `content/library/${d}/${f}`, section: d, slug: f.replace(/\.html$/, ''), raw, data: data as Data, html: content });
    }
  }
  return { sections, docs };
}

/** Every internal path the app serves, from src/app's folders and the content that fills its [params]. */
export function knownRoutes(root: string, params: Record<string, Set<string>>): (href: string) => boolean {
  const app = path.join(root, 'src', 'app');
  const patterns: string[][] = [];
  const walk = (dir: string, segs: string[]) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (e.name.startsWith('_') || e.name.startsWith('(') || e.name === 'api') continue;
        // Pages live under [lang] (the proxy's internal language segment, not part of any
        // address); signed-in/ holds the cached pages' twins (src/lib/public-cache.ts).
        if (e.name === '[lang]') walk(path.join(dir, e.name), segs);
        else if (e.name !== 'signed-in' || segs.length > 0) walk(path.join(dir, e.name), [...segs, e.name]);
      } else if (/^(page|route)\.tsx?$/.test(e.name)) patterns.push(segs);
    }
  };
  walk(app, []);
  const moved = new Set(MOVED.map((r) => r.source));
  return (href: string) => {
    const p = href.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
    if (moved.has(p)) return true;
    const segs = p === '/' ? [] : p.slice(1).split('/');
    return patterns.some((pat) => {
      if (pat.length !== segs.length) return false;
      return pat.every((s, i) => {
        if (!s.startsWith('[')) return s === segs[i];
        // A dynamic segment: check it against the content it shows, when we know that content.
        const key = `/${pat.slice(0, i).join('/')}/${s}`;
        const known = params[key];
        return known ? known.has(segs[i]) : true;
      });
    });
  };
}

/**
 * `updated` can't come before `published`, and neither can be in the future (a day of slack for
 * time zones). Missing or malformed dates are the schema's job (src/lib/schemas.ts DATES).
 */
export function datesProblem(published: string, updated: string, today: string, report: (message: string) => void) {
  if (updated < published) report(`updated: ${updated} is before published (${published})`);
  const tomorrow = new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10);
  for (const [k, v] of [['published', published], ['updated', updated]] as const) if (v > tomorrow) report(`${k}: ${v} is in the future`);
}

export function checkContent(root: string, today = new Date().toISOString().slice(0, 10)): Report {
  const errors: Problem[] = [];
  const notes: Problem[] = [];
  const warnings: Problem[] = [];
  const twins: Report['twins'] = [];
  const err = (file: string, message: string, line?: number) => errors.push({ file, line, message });

  // ---------- registers: bibliography and reviewers ----------
  const bibKeys = new Set<string>();
  const bibFile = 'content/bibliography.json';
  if (existsSync(path.join(root, bibFile))) {
    try {
      const r = BibliographySchema.safeParse(JSON.parse(readFileSync(path.join(root, bibFile), 'utf8')));
      if (r.success) for (const e of r.data) bibKeys.add(e.id);
      else for (const m of describeIssues(r.error)) err(bibFile, m);
    } catch (e) {
      err(bibFile, `isn't valid JSON: ${(e as Error).message}`);
    }
  }
  const roles = new Set<string>();
  const people = new Map<string, Set<string>>();
  const regFile = 'content/reviewers.json';
  if (existsSync(path.join(root, regFile))) {
    try {
      const r = RegisterSchema.safeParse(JSON.parse(readFileSync(path.join(root, regFile), 'utf8')));
      if (r.success) {
        for (const x of r.data.roles) roles.add(x.id);
        for (const p of r.data.people) {
          people.set(p.id, new Set(p.roles));
          for (const role of p.roles) if (!roles.has(role)) err(regFile, `${p.id} holds the role "${role}", which isn't one of the roles`);
        }
      } else for (const m of describeIssues(r.error)) err(regFile, m);
    } catch (e) {
      err(regFile, `isn't valid JSON: ${(e as Error).message}`);
    }
  }

  // ---------- Markdown content: schemas ----------
  const docs = (Object.keys(MD_DIRS) as MdDir[]).flatMap((d) => readDocs(root, d));
  const valid = new Map<string, Data>();
  for (const d of docs) {
    const schema = schemaFor(d.dir as MdDir, d.slug);
    const r = schema.safeParse(d.data);
    if (!r.success) {
      for (const issue of r.error.issues) {
        const where = issue.path.length ? issue.path.map(String).join('.') : '(top level)';
        err(d.file, `${where}: ${issue.message}`, lineOf(d.raw, issue.path[0] as string | undefined));
      }
    } else {
      valid.set(d.file, r.data as Data);
      const { published, updated } = r.data as { published: string; updated: string };
      datesProblem(published, updated, today, (m) => err(d.file, m, lineOf(d.raw, 'updated')));
    }
    for (const k of unknownKeys(schema, d.data)) notes.push({ file: d.file, line: lineOf(d.raw, k), message: `"${k}" isn't a known field (allowed, but check the spelling)` });
  }

  // ---------- Library ----------
  const lib = readLibrary(root, errors);
  const libIds = new Map<string, string>();
  for (const a of lib.docs) {
    const r = LibraryArticleMeta.safeParse(a.data);
    if (!r.success) for (const issue of r.error.issues) err(a.file, `${issue.path.map(String).join('.') || '(top level)'}: ${issue.message}`, lineOf(a.raw, issue.path[0] as string | undefined));
    else datesProblem(r.data.published, r.data.updated, today, (m) => err(a.file, m, lineOf(a.raw, 'updated')));
    const id = String(a.data.id ?? '');
    if (libIds.has(id)) err(a.file, `id "${id}" is also used by ${libIds.get(id)}`);
    libIds.set(id, a.file);
    if (!a.html.trim()) err(a.file, 'has no HTML body');
  }

  // ---------- twins ----------
  const byKey = new Map<string, Doc>();
  for (const d of docs) if (d.lang === 'en') byKey.set(`${d.dir}/${d.slug}`, d);
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const TWIN_FIELDS: Record<MdDir, string[]> = {
    course: ['n', 'unit', 'status', 'practiceSlug', 'minutes'],
    study: ['n', 'part', 'move'],
    questions: ['order', 'theme', 'sessions', 'sessionsOptOut', 'status'],
    practices: ['order', 'kind'],
    words: ['order'],
    follow: ['order', 'track'],
    leaders: ['order', 'track', 'part', 'minutes'],
    about: ['n'],
  };
  for (const d of docs.filter((x) => x.lang === 'en' && 'source_hash' in x.data)) err(d.file, 'source_hash: only a translation records the English it came from', lineOf(d.raw, 'source_hash'));
  for (const d of docs.filter((x) => x.lang !== 'en')) {
    const en = byKey.get(`${d.dir}/${d.slug}`);
    if (!en) {
      err(d.file, `is a translation, but content/${d.dir}/${d.slug}.md doesn't exist`);
      continue;
    }
    const enFile = en.file;
    // Staleness (F240): has the English changed since this translation was stamped?
    const recorded = d.data.source_hash;
    if (typeof recorded !== 'string' || !SOURCE_HASH_RE.test(recorded)) {
      twins.push({ file: d.file, en: enFile, state: 'unstamped' });
      warnings.push({ file: d.file, message: `has no source_hash: once it matches ${enFile}, run npm run i18n:stamp -- ${d.file}` });
    } else if (recorded !== sourceHash(en.raw)) {
      twins.push({ file: d.file, en: enFile, state: 'stale' });
      warnings.push({ file: d.file, line: lineOf(d.raw, 'source_hash'), message: `stale: ${enFile} changed since this translation was stamped (git log -p ${enFile} shows what changed; update this file, then npm run i18n:stamp -- ${d.file})` });
    } else twins.push({ file: d.file, en: enFile, state: 'current' });
    for (const k of TWIN_FIELDS[d.dir as MdDir]) {
      if (k === 'sessionsOptOut') {
        if (!!en.data[k] !== !!d.data[k]) err(d.file, `${k}: one of ${enFile} and this file has it and the other doesn't`, lineOf(d.raw, k));
        continue;
      }
      if (!same(en.data[k], d.data[k])) err(d.file, `${k}: ${JSON.stringify(d.data[k] ?? null)} here, ${JSON.stringify(en.data[k] ?? null)} in ${enFile}`, lineOf(d.raw, k));
    }
    if (d.dir === 'study') {
      const nb = (x: Data) => ((x.notebook ?? []) as { id?: string; kind?: string }[]).map((f) => `${f.id}:${f.kind ?? 'long'}`);
      if (!same(nb(en.data), nb(d.data))) err(d.file, `notebook: fields ${nb(d.data).join(', ') || '(none)'} here, ${nb(en.data).join(', ') || '(none)'} in ${enFile} (same ids, kinds and order, or saved notes get lost)`, lineOf(d.raw, 'notebook'));
    }
    if (d.dir === 'questions') {
      const labels = (x: Data) => ((x.standing ?? []) as { label?: string }[]).map((s) => s.label);
      if (!same(labels(en.data), labels(d.data))) err(d.file, `standing: labels ${labels(d.data).join(', ')} here, ${labels(en.data).join(', ')} in ${enFile}`, lineOf(d.raw, 'standing'));
      const refs = (x: Data) => ((x.reading ?? []) as unknown[]).map((r) => (r && typeof r === 'object' ? (r as { ref: string }).ref : null)).filter(Boolean);
      if (!same(refs(en.data), refs(d.data))) err(d.file, `reading: works ${refs(d.data).join(', ')} here, ${refs(en.data).join(', ')} in ${enFile}`, lineOf(d.raw, 'reading'));
    }
    if (d.dir === 'questions' || d.dir === 'practices') {
      const hrefs = (x: Data) => ((x.related ?? []) as { href?: string }[]).map((r) => r.href);
      if (!same(hrefs(en.data), hrefs(d.data))) err(d.file, `related: links ${hrefs(d.data).join(', ')} here, ${hrefs(en.data).join(', ')} in ${enFile}`, lineOf(d.raw, 'related'));
    }
    if (d.dir === 'leaders') {
      const links = (x: Data) => [(x.try as { href?: string } | undefined)?.href, ...((x.from ?? []) as { href?: string }[]).map((f) => f.href)];
      if (!same(links(en.data), links(d.data))) err(d.file, `try/from: links ${links(d.data).join(', ')} here, ${links(en.data).join(', ')} in ${enFile}`, lineOf(d.raw, 'from'));
      const n = (x: Data) => (Array.isArray(x.checklist) ? x.checklist.length : 0);
      if (n(en.data) !== n(d.data)) err(d.file, `checklist: ${n(d.data)} items here, ${n(en.data)} in ${enFile}`, lineOf(d.raw, 'checklist'));
    }
    if (d.dir === 'words') {
      const ws = (x: Data) => [((x.words ?? []) as { strong?: string }[]).map((w) => w.strong), x.verses];
      if (!same(ws(en.data), ws(d.data))) err(d.file, `words/verses: the Strong's numbers and verses differ from ${enFile}`, lineOf(d.raw, 'words'));
    }
    // Steps: the ## sections a page is read in (and, for a session, each half: participant and facilitator).
    const parts = (md: string) => (d.dir === 'course' ? md.split(/<!-- (?:participant|facilitator) -->/) : [md]).map(steps);
    if (!same(parts(en.body), parts(d.body))) err(d.file, `steps: ${parts(d.body).join('/')} ## sections here, ${parts(en.body).join('/')} in ${enFile}`);
  }

  // ---------- links ----------
  const en = (dir: string) => docs.filter((d) => d.dir === dir && d.lang === 'en');
  const sessionNs = new Set(en('course').filter((d) => /^session-\d+$/.test(d.slug)).map((d) => String(d.data.n)));
  const lessonNs = new Set(en('study').map((d) => String(d.data.n)));
  const libSlugs = (s: string) => new Set(lib.docs.filter((a) => a.section === s).map((a) => a.slug));
  const params: Record<string, Set<string>> = {
    '/questions/[slug]': new Set(en('questions').map((d) => d.slug)),
    '/practices/[slug]': new Set(en('practices').map((d) => d.slug)),
    '/study/families/[slug]': new Set(en('words').map((d) => d.slug)),
    '/follow/first-weeks/[slug]': new Set(en('follow').filter((d) => d.data.track === 'first-weeks').map((d) => d.slug)),
    '/facilitate/first-night/[slug]': new Set(en('leaders').filter((d) => d.data.track === 'first-night').map((d) => d.slug)),
    '/course/[n]': sessionNs,
    '/study/[n]': lessonNs,
    '/about/[slug]': new Set([...en('about').map((d) => d.slug), ...libSlugs('colophon')]),
    '/course/pathway/[slug]': libSlugs('encounter'),
    '/facilitate/pathway/[slug]': libSlugs('encounter'),
    '/library/[section]': new Set(['reflections', 'roots', 'provenance', 'wonder']),
  };
  const routeOk = knownRoutes(root, params);
  const libraryOk = (href: string) => {
    const m = href.split(/[?#]/)[0].match(/^\/library\/([a-z]+)\/([a-z0-9-]+)\/?$/);
    return m ? libSlugs(m[1]).has(m[2]) && ['reflections', 'roots', 'provenance', 'wonder'].includes(m[1]) : routeOk(href);
  };
  const checkHref = (file: string, href: string, line?: number) => {
    if (!href.startsWith('/') || href.startsWith('//')) return;
    if (href.startsWith('/api/') || /\.(pdf|vtt|mp4|mp3|png|jpe?g|webp|svg|txt|json)$/.test(href.split(/[?#]/)[0])) return;
    if (!libraryOk(href)) err(file, `links to ${href}, which isn't a page on the site`, line);
  };
  for (const d of docs) {
    for (const r of (Array.isArray(d.data.related) ? d.data.related : []) as { href?: unknown }[]) if (typeof r?.href === 'string') checkHref(d.file, r.href, lineOf(d.raw, 'related'));
    if (d.dir === 'leaders') {
      const t = d.data.try as { href?: unknown } | undefined;
      if (typeof t?.href === 'string') checkHref(d.file, t.href, lineOf(d.raw, 'try'));
      for (const f of (Array.isArray(d.data.from) ? d.data.from : []) as { href?: unknown }[]) if (typeof f?.href === 'string') checkHref(d.file, f.href, lineOf(d.raw, 'from'));
    }
    const fmEnd = d.raw.length - d.body.length;
    for (const m of prose(d.body).matchAll(/\]\((\/[^)\s]*)/g)) checkHref(d.file, m[1], lineAt(d.raw, fmEnd + d.body.indexOf(m[1])));
    if (d.dir === 'course' && typeof d.data.practiceSlug === 'string' && !params['/practices/[slug]'].has(d.data.practiceSlug))
      err(d.file, `practiceSlug: there's no practice "${d.data.practiceSlug}" in content/practices`, lineOf(d.raw, 'practiceSlug'));
    if (d.dir === 'questions' && Array.isArray(d.data.sessions)) {
      for (const n of d.data.sessions) if (!sessionNs.has(String(n))) err(d.file, `sessions: there's no session ${String(n)}`, lineOf(d.raw, 'sessions'));
      if (!d.data.sessions.length && !d.data.sessionsOptOut) err(d.file, 'sessions: empty, and no sessionsOptOut saying why', lineOf(d.raw, 'sessions'));
    }
  }
  for (const a of lib.docs) {
    const fmEnd = a.raw.length - a.html.length;
    for (const m of a.html.matchAll(/href="(\/[^"]*)"/g)) checkHref(a.file, m[1], lineAt(a.raw, fmEnd + (m.index ?? 0)));
  }

  // ---------- sources and reviews ----------
  for (const d of docs) {
    for (const field of ['reading', 'sources']) {
      const list = d.data[field];
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (item && typeof item === 'object' && 'ref' in item) {
          const key = String((item as { ref: unknown }).ref);
          if (bibKeys.size && !bibKeys.has(key)) err(d.file, `${field}: "${key}" isn't an id in content/bibliography.json`, lineOf(d.raw, field));
        }
      }
    }
  }
  const reviewed = [...docs.map((d) => ({ file: d.file, raw: d.raw, data: d.data })), ...lib.docs.map((a) => ({ file: a.file, raw: a.raw, data: a.data }))];
  for (const d of reviewed) {
    if (!Array.isArray(d.data.reviews)) continue;
    for (const r of d.data.reviews as { who?: string; role?: string }[]) {
      const held = people.get(String(r?.who));
      if (!held) err(d.file, `reviews: "${r?.who}" isn't in content/reviewers.json`, lineOf(d.raw, 'reviews'));
      else if (!roles.has(String(r.role))) err(d.file, `reviews: "${r.role}" isn't one of the review roles`, lineOf(d.raw, 'reviews'));
      else if (!held.has(String(r.role))) err(d.file, `reviews: ${r.who} doesn't hold the role "${r.role}"`, lineOf(d.raw, 'reviews'));
    }
  }

  // ---------- house rules a translator can trip on ----------
  const CANON = /^(consensus|strong majority|debated|my read|our read|rejected)\b/i;
  for (const d of [...docs.map((x) => ({ file: x.file, raw: x.raw })), ...lib.docs.map((x) => ({ file: x.file, raw: x.raw }))]) {
    // `source:` is the vault file a session was imported from, kept verbatim for provenance.
    for (const m of d.raw.matchAll(/^(?!source:).*(?:—|&mdash;)/gm)) err(d.file, 'em dash: use a comma, a colon, parentheses or two sentences', lineAt(d.raw, m.index ?? 0));
  }
  for (const d of docs) {
    for (const m of d.body.matchAll(/\*\[([^\]]*)\]\*(?!\()/g)) {
      if (!CANON.test(m[1].trim())) err(d.file, `label [${m[1]}] isn't one of the five (consensus, strong majority, debated, our read, rejected)`, lineAt(d.raw, d.raw.length - d.body.length + (m.index ?? 0)));
    }
  }

  return { errors, notes, warnings, twins, files: docs.length + lib.docs.length };
}

export const formatProblem = (p: Problem) => `${p.file}${p.line ? `:${p.line}` : ''}  ${p.message}`;
