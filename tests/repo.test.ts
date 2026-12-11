import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createUser } from '@/lib/auth';
import { saveStage } from '@/lib/journey';
import { cleanCursor, cleanPeopleQuery, lastDone, listUsers, notesWithPrefix, practiceDayCount, recentAnswers, recentNotes, stageCounts, stageOf } from '@/lib/repo';
import { saveEntry, startStudy } from '@/lib/notebook';

/** The typed reads that replaced inline SQL in pages (F191, narrow): each runs against a real database. */

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

let seq = 0;
const person = (name = `Person ${seq + 1}`, email?: string) => createUser(db, { email: email ?? `repo-${++seq}@example.org`, name, password: 'long enough pw' });
const note = (userId: number, key: string, body: string, at: string) =>
  db.query('INSERT INTO notes (user_id, item_key, body, updated_at) VALUES ($1, $2, $3, $4)', [userId, key, body, at]);

describe('stageOf', () => {
  it("reads only that member's answer, and null before they answer", async () => {
    const a = await person();
    const b = await person();
    expect(await stageOf(db, a.id)).toBeNull();
    await saveStage(db, a.id, 'ready');
    expect(await stageOf(db, a.id)).toBe('ready');
    expect(await stageOf(db, b.id)).toBeNull();
  });

  it('counts are aggregate only', async () => {
    const before = await stageCounts(db);
    const c = await person();
    await saveStage(db, c.id, 'following');
    const after = await stageCounts(db);
    expect(after.users).toBe(before.users + 1);
    expect(after.following).toBe(before.following + 1);
    expect(after.ready).toBe(before.ready);
    expect(Object.keys(after).sort()).toEqual(['following', 'ready', 'users']);
  });
});

describe('notes', () => {
  it('recentNotes: newest first, at most the limit, only the member’s own', async () => {
    const a = await person();
    const b = await person();
    await note(a.id, 'course:1', 'one', '2026-01-01T00:00:00Z');
    await note(a.id, 'course:2', 'two', '2026-01-03T00:00:00Z');
    await note(a.id, 'study:1', 'three', '2026-01-02T00:00:00Z');
    await note(a.id, 'question:hell', 'four', '2026-01-04T00:00:00Z');
    await note(b.id, 'course:3', 'theirs', '2026-02-01T00:00:00Z');
    const rows = await recentNotes(db, a.id, 3);
    expect(rows.map((r) => r.body)).toEqual(['four', 'two', 'three']);
    expect(rows[0].updated_at).toMatch(/^2026-01-0[34]/); // Postgres timestamp text, in the server's zone
    expect((await recentNotes(db, a.id, 0)).length).toBe(1);
  });

  it('recentAnswers: the member’s latest notebook answers, with their passage', async () => {
    const a = await person();
    const b = await person();
    const study = (await startStudy(db, a.id, 'Mark 2:1–12'))!;
    const other = (await startStudy(db, b.id, 'Ruth 1'))!;
    expect(await saveEntry(db, a.id, study.id, 'observe-who', 'Four friends')).toBe(true);
    await saveEntry(db, b.id, other.id, 'observe-who', 'not theirs');
    const rows = await recentAnswers(db, a.id, 3);
    expect(rows.map((r) => [r.body, r.passage, r.study_id])).toEqual([['Four friends', 'Mark 2:1–12', study.id]]);
  });

  it('notesWithPrefix keeps to one course', async () => {
    const a = await person();
    await note(a.id, 'course:1', 'one', '2026-01-01T00:00:00Z');
    await note(a.id, 'course:first-impression', 'first', '2026-01-01T00:00:00Z');
    await note(a.id, 'study:1', 'study', '2026-01-01T00:00:00Z');
    await note(a.id, 'courses:1', 'not a course key', '2026-01-01T00:00:00Z');
    expect((await notesWithPrefix(db, a.id, 'course:')).map((r) => r.item_key).sort()).toEqual(['course:1', 'course:first-impression']);
  });
});

describe('practice days and the last finished lesson', () => {
  it('counts distinct practice days per course, and finds the latest finished lesson', async () => {
    const a = await person();
    for (const [day, key] of [['2026-01-01', 'course:2'], ['2026-01-02', 'course:3'], ['2026-01-03', 'practice:lament']])
      await db.query('INSERT INTO practice_log (user_id, day, item_key) VALUES ($1, $2, $3)', [a.id, day, key]);
    expect(await practiceDayCount(db, a.id, 'course:')).toBe(2);
    expect(await practiceDayCount(db, a.id, 'study:')).toBe(0);
    expect(await lastDone(db, a.id, 'course:')).toBeNull();
    await db.query("INSERT INTO progress (user_id, item_key, completed_at) VALUES ($1, 'course:1', '2026-01-01T10:00:00Z'), ($1, 'course:2', '2026-01-05T10:00:00Z'), ($1, 'study:1', '2026-01-09T10:00:00Z')", [a.id]);
    expect(await lastDone(db, a.id, 'course:')).toEqual({ item_key: 'course:2', day: '2026-01-05' });
  });
});

describe('listUsers: the admin people list', () => {
  let ids: number[] = [];
  beforeAll(async () => {
    ids = [];
    for (let i = 0; i < 7; i++) ids.push((await person(`Pager ${i}`, `pager-${i}@list.example`)).id);
    ids.push((await person('Ana 100%_done', 'ana@list.example')).id);
  });

  it('pages newest first with a cursor, and says when there are no more', async () => {
    const seen: number[] = [];
    let cursor: number | null = null;
    for (let page = 0; page < 10; page++) {
      const r: Awaited<ReturnType<typeof listUsers>> = await listUsers(db, { q: 'list.example', cursor, limit: 3 });
      expect(r.users.length).toBeLessThanOrEqual(3);
      seen.push(...r.users.map((u) => u.id));
      if (!r.next) break;
      expect(r.next).toBe(r.users.at(-1)!.id);
      cursor = r.next;
    }
    expect(seen).toEqual([...ids].sort((a, b) => b - a));
  });

  it('searches names and emails, case ignored, with % and _ taken literally', async () => {
    expect((await listUsers(db, { q: 'PAGER 3' })).users.map((u) => u.name)).toEqual(['Pager 3']);
    expect((await listUsers(db, { q: 'ana@LIST' })).users.map((u) => u.name)).toEqual(['Ana 100%_done']);
    expect((await listUsers(db, { q: '100%_' })).users.length).toBe(1);
    expect((await listUsers(db, { q: '%' })).users.map((u) => u.name)).toEqual(['Ana 100%_done']);
    expect((await listUsers(db, { q: '_' })).users.map((u) => u.name)).toEqual(['Ana 100%_done']);
    expect((await listUsers(db, { q: 'nobody-like-this' })).users).toEqual([]);
  });

  it('with no search, lists everyone (paged)', async () => {
    const { users, next } = await listUsers(db, { limit: 500 });
    expect(users.length).toBe(Number((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM users'))[0].n));
    expect(next).toBeNull();
    expect(users.every((u) => 'email' in u && 'role' in u && !('password_hash' in u))).toBe(true);
  });

  it('cleans what comes from the URL', () => {
    expect(cleanPeopleQuery('  a   b ')).toBe('a b');
    expect(cleanPeopleQuery(['x'])).toBe('');
    expect(cleanPeopleQuery('x'.repeat(500)).length).toBe(120);
    expect(cleanCursor('42')).toBe(42);
    for (const bad of ['0', '-1', '1.5', 'abc', '', undefined, '99999999999']) expect(cleanCursor(bad), String(bad)).toBeNull();
  });
});

describe('pages use these, not inline SQL', () => {
  const read = (f: string) => readFileSync(path.resolve(__dirname, '..', f), 'utf8');
  it('member home, the desk and the You page', () => {
    expect(read('src/components/home/member-home.tsx')).not.toMatch(/db\.query/);
    expect(read('src/app/[lang]/facilitate/page.tsx')).not.toMatch(/FROM users|journey_stage|LIMIT 200/);
    expect(read('src/app/[lang]/you/page.tsx')).not.toMatch(/journey_stage/);
  });
});
