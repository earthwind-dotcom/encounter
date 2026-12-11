import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, migrate, type Db } from '@/lib/db';
import { createUser, throttle, type User } from '@/lib/auth';
import { MIGRATIONS } from '@/lib/migrations';
import { listSuggestions, noteSuggestion, reviewSuggestion, submitSuggestion, suggestionCounts, suggestionKind } from '@/lib/suggestions';
import { SUGGEST, SUGGEST_KIND, SUGGEST_STATUS } from '@/lib/suggest-copy';

/** F243: "Suggest an edit". Signed-in members write, admins read and mark, nobody else sees anything. */

// The server actions run against this test database and whoever `who` says is signed in.
let db: Db;
let who: User | null = null;
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));
vi.mock('@/lib/session', () => ({ getCurrentUser: async () => who }));
vi.mock('@/lib/lang', () => ({ getLang: async () => 'en' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-real-ip': '9.9.9.9' }) }));
vi.mock('next/cache', () => ({ refresh: () => {}, revalidatePath: () => {} }));

let admin: User, facilitator: User, learner: User;
beforeAll(async () => {
  db = await createTestDb();
  admin = await createUser(db, { email: 'admin@x.test', name: 'Ada', password: 'correct horse battery', role: 'admin' });
  facilitator = await createUser(db, { email: 'fac@x.test', name: 'Fay', password: 'correct horse battery', role: 'facilitator' });
  learner = await createUser(db, { email: 'lea@x.test', name: 'Leo', password: 'correct horse battery', role: 'learner' });
});
beforeEach(() => throttle.reset());

const good = { page: '/questions/hell', wrong: 'The second paragraph misquotes Mark 9:48.', suggested: 'Quote it as the BSB has it.', source: 'BSB, Mark 9:48', lang: 'es' };

describe('migration 14', () => {
  it('is id 14 (12 is reserved by an open branch, 13 is measures) and safe to run twice', async () => {
    expect(MIGRATIONS.find((m) => m.id === 14)?.name).toMatch(/edit suggestions/);
    expect(MIGRATIONS.some((m) => m.id === 12)).toBe(false);
    await migrate(db);
    await db.exec(MIGRATIONS.find((m) => m.id === 14)!.sql);
    const rows = await db.query<{ id: number }>('SELECT id FROM schema_migrations WHERE id = 14');
    expect(rows).toHaveLength(1);
  });
});

describe('which pages take suggestions', () => {
  it('only the content pages: sessions, lessons, questions, practices, word families, Library articles', () => {
    expect(suggestionKind('/course/3')).toBe('session');
    expect(suggestionKind('/study/12')).toBe('lesson');
    expect(suggestionKind('/questions/hell')).toBe('question');
    expect(suggestionKind('/practices/lament')).toBe('practice');
    expect(suggestionKind('/study/families/flesh')).toBe('word');
    expect(suggestionKind('/library/roots/sheol')).toBe('library');
    for (const p of ['/', '/facilitate', '/account', '/library/colophon/x', '/questions/../account', 'https://evil.test/questions/x', '/questions/x?y=1', '/talk']) expect(suggestionKind(p), p).toBeNull();
  });
});

describe('submitting', () => {
  it('refuses a visitor who isn’t signed in, and stores nothing', async () => {
    const before = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM edit_suggestions'))[0].n;
    expect(await submitSuggestion(db, null, good)).toEqual({ ok: false, error: 'signin' });
    expect((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM edit_suggestions'))[0].n).toBe(before);
  });
  it('stores a member’s suggestion with the page’s kind and language, as new', async () => {
    const r = await submitSuggestion(db, learner, good);
    expect(r.ok).toBe(true);
    const [row] = await db.query<Record<string, unknown>>('SELECT * FROM edit_suggestions WHERE id = $1', [r.ok ? r.id : 0]);
    expect(row).toMatchObject({ user_id: learner.id, page: '/questions/hell', kind: 'question', lang: 'es', status: 'new', source: 'BSB, Mark 9:48' });
  });
  it('refuses a page that isn’t a content page, an empty "what’s wrong" and overlong text', async () => {
    expect(await submitSuggestion(db, learner, { ...good, page: '/facilitate' })).toEqual({ ok: false, error: 'page' });
    expect(await submitSuggestion(db, learner, { ...good, wrong: '  ' })).toEqual({ ok: false, error: 'wrong' });
    expect(await submitSuggestion(db, learner, { ...good, suggested: 'x'.repeat(2001) })).toEqual({ ok: false, error: 'suggested' });
    expect(await submitSuggestion(db, learner, { ...good, source: 'x'.repeat(501) })).toEqual({ ok: false, error: 'source' });
  });
  it('falls back to English for an unknown language', async () => {
    const r = await submitSuggestion(db, learner, { ...good, lang: 'fr' });
    const [row] = await db.query<{ lang: string }>('SELECT lang FROM edit_suggestions WHERE id = $1', [r.ok ? r.id : 0]);
    expect(row.lang).toBe('en');
  });
});

describe('the review list (authz)', () => {
  it('is for admins only: facilitators, learners and visitors get null, not an empty list', async () => {
    expect(await listSuggestions(db, null)).toBeNull();
    expect(await listSuggestions(db, learner)).toBeNull();
    expect(await listSuggestions(db, facilitator)).toBeNull();
    expect(await suggestionCounts(db, facilitator)).toBeNull();
    const rows = await listSuggestions(db, admin);
    expect(rows?.length).toBeGreaterThan(0);
    expect(rows?.[0]).toMatchObject({ author: 'Leo', status: 'new' });
  });
  it('only an admin can accept, decline, reopen or note one', async () => {
    const r = await submitSuggestion(db, learner, good);
    const id = r.ok ? r.id : 0;
    for (const u of [null, learner, facilitator]) {
      expect(await reviewSuggestion(db, u, id, 'accepted', 'sneaky')).toBe(false);
      expect(await noteSuggestion(db, u, id, 'sneaky')).toBe(false);
    }
    const [untouched] = await db.query<{ status: string; note: string }>('SELECT status, note FROM edit_suggestions WHERE id = $1', [id]);
    expect(untouched).toEqual({ status: 'new', note: '' });

    expect(await reviewSuggestion(db, admin, id, 'accepted', 'Fixed in the next PR')).toBe(true);
    const [acc] = await db.query<{ status: string; note: string; reviewed_by: number }>('SELECT status, note, reviewed_by FROM edit_suggestions WHERE id = $1', [id]);
    expect(acc).toEqual({ status: 'accepted', note: 'Fixed in the next PR', reviewed_by: admin.id });
    expect(await reviewSuggestion(db, admin, id, 'new')).toBe(true);
    const [reopened] = await db.query<{ status: string; note: string; reviewed_by: number | null }>('SELECT status, note, reviewed_by FROM edit_suggestions WHERE id = $1', [id]);
    expect(reopened).toEqual({ status: 'new', note: 'Fixed in the next PR', reviewed_by: null });
    expect(await reviewSuggestion(db, admin, id, 'published')).toBe(false);
    expect(await reviewSuggestion(db, admin, -1, 'declined')).toBe(false);
    expect(await noteSuggestion(db, admin, id, 'Asked Tanner')).toBe(true);
  });
  it('accepting never touches the content files', async () => {
    const src = readFileSync('src/lib/suggestions.ts', 'utf8') + readFileSync('src/app/suggest-actions.ts', 'utf8');
    expect(src).not.toMatch(/writeFile|node:fs|from 'fs'/);
  });
  it('deleting an account deletes its suggestions', async () => {
    const temp = await createUser(db, { email: 'gone@x.test', name: 'Gone', password: 'correct horse battery' });
    await submitSuggestion(db, temp, good);
    await db.query('DELETE FROM users WHERE id = $1', [temp.id]);
    expect(await db.query('SELECT id FROM edit_suggestions WHERE user_id = $1', [temp.id])).toEqual([]);
  });
});

describe('the server actions', () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  it('refuse a visitor without counting against the throttle', async () => {
    const { suggestEditAction } = await import('@/app/suggest-actions');
    who = null;
    expect(await suggestEditAction(undefined, form(good))).toEqual({ error: SUGGEST.errSignin.en });
  });
  it('take five suggestions from one address in a quarter hour, then ask them to wait', async () => {
    const { suggestEditAction } = await import('@/app/suggest-actions');
    who = learner;
    for (let i = 0; i < 5; i++) expect(await suggestEditAction(undefined, form(good))).toEqual({ ok: true });
    expect(await suggestEditAction(undefined, form(good))).toEqual({ error: SUGGEST.errBusy.en });
  });
  it('the review action does nothing for a facilitator, and works for an admin', async () => {
    const { reviewSuggestionAction } = await import('@/app/suggest-actions');
    const r = await submitSuggestion(db, learner, good);
    const id = String(r.ok ? r.id : 0);
    who = facilitator;
    await reviewSuggestionAction(form({ id, intent: 'declined', note: 'no' }));
    expect((await db.query<{ status: string }>('SELECT status FROM edit_suggestions WHERE id = $1', [id]))[0].status).toBe('new');
    who = admin;
    await reviewSuggestionAction(form({ id, intent: 'declined', note: 'Our source says otherwise' }));
    expect((await db.query<{ status: string; note: string }>('SELECT status, note FROM edit_suggestions WHERE id = $1', [id]))[0]).toEqual({ status: 'declined', note: 'Our source says otherwise' });
  });
  it('never email anything', () => {
    for (const f of ['src/lib/suggestions.ts', 'src/app/suggest-actions.ts', 'src/components/suggest-edit.tsx', 'src/components/suggest-edit-form.tsx', 'src/app/[lang]/facilitate/suggestions/page.tsx']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/@\/lib\/email|sendMail|sendEmail|nodemailer|gmail/i);
    }
  });
});

describe('pages', () => {
  it('the review page is admin-only and the form sits on every content page', () => {
    const page = readFileSync('src/app/[lang]/facilitate/suggestions/page.tsx', 'utf8');
    expect(page).toMatch(/if \(me\.role !== 'admin'\) notFound\(\);/);
    for (const f of ['src/app/[lang]/course/[n]/page.tsx', 'src/app/[lang]/study/[n]/page.tsx', 'src/app/[lang]/questions/[slug]/page.tsx', 'src/app/[lang]/practices/[slug]/page.tsx', 'src/app/[lang]/study/families/[slug]/page.tsx', 'src/components/legacy-article.tsx']) {
      expect(readFileSync(f, 'utf8'), f).toContain('<SuggestEdit page=');
    }
  });
  it('ties the error to every field, like the other forms', () => {
    const form = readFileSync('src/components/suggest-edit-form.tsx', 'utf8');
    expect(form).toMatch(/id=\{errId\}/);
    expect(form.match(/aria-describedby=\{describe\(/g)?.length).toBe(3);
  });
  it('has English, Spanish and Portuguese for every string', () => {
    for (const rec of [SUGGEST, SUGGEST_KIND, SUGGEST_STATUS]) {
      for (const [k, v] of Object.entries(rec)) for (const l of ['en', 'es', 'pt'] as const) expect((v as Record<string, string>)[l], `${k}.${l}`).toBeTruthy();
    }
  });
});
