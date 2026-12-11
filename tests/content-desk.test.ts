import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildDesk, cellFor, countWords, deskCounts, DESK_KINDS, DESK_NEEDS, filterDesk, needs, withSuggestions, type DeskRow } from '@/lib/content-desk';
import { sourceHash, withSourceHash } from '@/lib/source-hash';
import { DESK, DESK_CELL, DESK_KIND, DESK_NEED } from '@/lib/desk-copy';
import { ROUTE_MATRIX, ADMIN } from '@/lib/authz-matrix';
import { createTestDb, type Db } from '@/lib/db';
import { createUser, type User } from '@/lib/auth';
import { openSuggestionsByPage } from '@/lib/suggestions';

/** F243: the content desk. One row per item, EN/ES/PT by the F240 hash, filters for "what needs me". */
const ROOT = path.resolve(__dirname, '..');

let tmp: string;
const EN = (title: string, body = 'One two three four five.') => `---\ntitle: "${title}"\norder: 1\n---\n\n${body}\n`;
const put = (rel: string, text: string) => {
  mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true });
  writeFileSync(path.join(tmp, rel), text);
};

beforeAll(() => {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'desk-'));
  // current: ES stamped with the English's hash; PT never started
  const a = EN('Current one');
  put('content/questions/current.md', a);
  put('content/questions/current.es.md', withSourceHash(EN('Uno al día'), sourceHash(a)));
  // stale: ES stamped with an old hash; PT unstamped
  const b = EN('Stale one', 'The English changed after the translation.');
  put('content/questions/stale.md', b);
  put('content/questions/stale.es.md', withSourceHash(EN('Atrasada'), sourceHash(EN('Stale one', 'Older English.'))));
  put('content/questions/stale.pt.md', EN('Atrasada pt'));
  // missing: no Spanish at all, but reviewed
  put('content/practices/lonely.md', `---\ntitle: "Lonely"\norder: 1\nreviews:\n  - { who: jdoe, role: sources, date: 2026-11-01, scope: "All of it" }\n---\n\nWords here.\n`);
  // a session and a lesson get their numbered addresses
  put('content/course/session-03.md', EN('Session three'));
  put('content/study/lesson-07.md', EN('Lesson seven'));
  // a Library article keeps its languages in one file
  put('content/library/roots/sheol.html', `---\nid: "x"\nn: "1"\norder: 1\ntitle:\n  en: "Sheol"\n  es: "Seol"\nref: "r"\nlangs: [en, es]\n---\n<div class="l-en"><p>The grave and the pit.</p></div><div class="l-es"><p>La tumba y la fosa.</p></div>`);
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const row = (rows: DeskRow[], file: string) => rows.find((r) => r.file === file)!;

describe('desk rows', () => {
  it('shows present, stale, unstamped and missing by the F240 hash', () => {
    const rows = buildDesk(tmp);
    expect(row(rows, 'content/questions/current.md').langs).toEqual({ en: 'present', es: 'present', pt: 'missing' });
    expect(row(rows, 'content/questions/stale.md').langs).toEqual({ en: 'present', es: 'stale', pt: 'unstamped' });
    expect(row(rows, 'content/practices/lonely.md').langs).toEqual({ en: 'present', es: 'missing', pt: 'missing' });
  });
  it('gives each item its page address, kind, word count and review ledger', () => {
    const rows = buildDesk(tmp);
    expect(row(rows, 'content/course/session-03.md')).toMatchObject({ kind: 'session', href: '/course/3', title: 'Session three' });
    expect(row(rows, 'content/study/lesson-07.md')).toMatchObject({ kind: 'lesson', href: '/study/7' });
    expect(row(rows, 'content/questions/current.md')).toMatchObject({ kind: 'question', href: '/questions/current', words: 5 });
    expect(row(rows, 'content/practices/lonely.md').reviews).toEqual([{ who: 'jdoe', role: 'sources', date: '2026-11-01' }]);
    const lib = row(rows, 'content/library/roots/sheol.html');
    expect(lib).toMatchObject({ kind: 'library', href: '/library/roots/sheol', title: 'Sheol', twins: false, words: 5 });
    expect(lib.langs).toEqual({ en: 'present', es: 'present', pt: 'missing' });
  });
  it('never lists the translations as rows of their own', () => {
    expect(buildDesk(tmp).some((r) => /\.(es|pt)\.md$/.test(r.file))).toBe(false);
  });
  it('cellFor reads a missing file as missing', () => {
    expect(cellFor(path.join(tmp, 'nope.es.md'), EN('x'))).toBe('missing');
  });
  it('counts words, not markup', () => {
    expect(countWords('## A heading\n\n**Bold** and `code` <em>here</em> -- ok')).toBe(7);
  });
});

describe('filters: what needs me', () => {
  it('missing = no Spanish; a page without Portuguese is not missing', () => {
    const rows = buildDesk(tmp);
    expect(filterDesk(rows, 'missing').map((r) => r.file)).toEqual(expect.arrayContaining(['content/practices/lonely.md']));
    expect(needs(row(rows, 'content/questions/current.md'), 'missing')).toBe(false);
  });
  it('stale = a translation behind its English or never stamped', () => {
    const rows = buildDesk(tmp);
    expect(filterDesk(rows, 'stale').map((r) => r.file)).toEqual(['content/questions/stale.md']);
  });
  it('unreviewed = nobody in the ledger', () => {
    const rows = buildDesk(tmp);
    expect(filterDesk(rows, 'unreviewed').some((r) => r.file === 'content/practices/lonely.md')).toBe(false);
    expect(filterDesk(rows, 'unreviewed').some((r) => r.file === 'content/questions/stale.md')).toBe(true);
  });
  it('suggested = open suggestions on that page; kind narrows further', () => {
    const rows = withSuggestions(buildDesk(tmp), [{ page: '/questions/stale', n: 2 }, { page: '/elsewhere', n: 9 }]);
    expect(filterDesk(rows, 'suggested').map((r) => [r.file, r.suggestions])).toEqual([['content/questions/stale.md', 2]]);
    expect(filterDesk(rows, 'suggested', 'practice')).toEqual([]);
    expect(filterDesk(rows, undefined, 'question')).toHaveLength(2);
    const c = deskCounts(rows);
    expect(c).toMatchObject({ suggested: 1, stale: 1 });
    expect(c.all).toBe(rows.length);
  });
});

describe('the real content', () => {
  const rows = buildDesk(ROOT);
  it('has a row for every English content file and every routed Library article', () => {
    expect(rows.filter((r) => r.kind === 'lesson').length).toBeGreaterThanOrEqual(36);
    expect(rows.filter((r) => r.kind === 'session').length).toBe(13);
    for (const k of ['question', 'practice', 'word', 'library'] as const) expect(rows.some((r) => r.kind === k), k).toBe(true);
    expect(new Set(rows.map((r) => r.file)).size).toBe(rows.length);
    expect(rows.every((r) => r.href.startsWith('/') && r.words > 0 && r.title)).toBe(true);
  });
  it('every Markdown item with Spanish has a stamped, matching or flagged state, never an error', () => {
    for (const r of rows) for (const l of ['es', 'pt'] as const) expect(['present', 'stale', 'unstamped', 'missing']).toContain(r.langs[l]);
  });
});

describe('who sees it', () => {
  let db: Db;
  let admin: User, facilitator: User, learner: User;
  beforeAll(async () => {
    db = await createTestDb();
    admin = await createUser(db, { email: 'desk-admin@x.test', name: 'Ada', password: 'correct horse battery', role: 'admin' });
    facilitator = await createUser(db, { email: 'desk-fac@x.test', name: 'Fay', password: 'correct horse battery', role: 'facilitator' });
    learner = await createUser(db, { email: 'desk-lea@x.test', name: 'Leo', password: 'correct horse battery', role: 'learner' });
    await db.query(`INSERT INTO edit_suggestions (user_id, page, kind, lang, wrong) VALUES ($1, '/course/3', 'session', 'en', 'a typo'), ($1, '/course/3', 'session', 'es', 'another'), ($1, '/course/4', 'session', 'en', 'done')`, [learner.id]);
    await db.query(`UPDATE edit_suggestions SET status = 'accepted' WHERE page = '/course/4'`);
  });
  it('the route is admin-only in the authz matrix (the matrix test renders it as each role)', () => {
    expect(ROUTE_MATRIX['/facilitate/content']).toBe(ADMIN);
  });
  it('open suggestion counts are for admins only, and count only new ones', async () => {
    expect(await openSuggestionsByPage(db, null)).toBeNull();
    expect(await openSuggestionsByPage(db, learner)).toBeNull();
    expect(await openSuggestionsByPage(db, facilitator)).toBeNull();
    expect(await openSuggestionsByPage(db, admin)).toEqual([{ page: '/course/3', n: 2 }]);
  });
  it('the facilitator desk links to it for admins only', () => {
    const src = readFileSync(path.join(ROOT, 'src/app/[lang]/facilitate/page.tsx'), 'utf8');
    expect(src).toMatch(/\{me\.role === 'admin' && \(\s*<Link href=\{lhref\(lang, '\/facilitate\/content'\)\}/);
  });
});

describe('copy', () => {
  it('has Spanish and Portuguese for every string', () => {
    const all = [...Object.values(DESK), ...Object.values(DESK_CELL), ...Object.values(DESK_KIND), ...DESK_NEEDS.flatMap((n) => [DESK_NEED[n].label, DESK_NEED[n].hint])];
    for (const s of all) for (const l of ['en', 'es', 'pt'] as const) expect(s[l]?.trim(), JSON.stringify(s)).toBeTruthy();
    expect(DESK.title.es).not.toBe(DESK.title.en);
    expect(DESK_KINDS.every((k) => DESK_KIND[k])).toBe(true);
  });
});
