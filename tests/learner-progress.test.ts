import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createSession, createUser, SESSION_COOKIE } from '@/lib/auth';
import { saveStage } from '@/lib/journey';
import { cleanPage, learnerDetail, lessonKeysFor, listLearners } from '@/lib/learner-progress';
import { courseTracks, doneIn } from '@/lib/learner-tracks';
import { COURSES } from '@/lib/courses';
import { getSessions } from '@/lib/content';
import { getLessons, KIND_PARTS, isKindPart } from '@/lib/study';
import { TRACK_META } from '@/lib/study-tracks';
import { LANGS } from '@/lib/i18n';

/**
 * The admin's learner progress pages (/facilitate/learners): what they read, that the course
 * counts come from the content, that only admins get in, and that nothing anyone wrote is read.
 */

const jar = new Map<string, string>();
let db: Db;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    has: (name: string) => jar.has(name),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () => new Headers({ 'user-agent': 'vitest', 'accept-language': 'en-US', host: 'localhost' }),
  draftMode: async () => ({ isEnabled: false }),
}));
vi.mock('next/navigation', async (orig) => ({
  ...(await orig<typeof import('next/navigation')>()),
  redirect: (to: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to });
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));

beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

let seq = 0;
const person = (role: 'learner' | 'facilitator' | 'admin' = 'learner', name = `Learner ${seq + 1}`) =>
  createUser(db, { email: `lp-${++seq}@example.org`, name, password: 'long enough pw', role });
const done = (userId: number, key: string, at: string) => db.query('INSERT INTO progress (user_id, item_key, completed_at) VALUES ($1, $2, $3)', [userId, key, at]);

describe('the course tracks come from the registry and the content', () => {
  it('one track per course, the study split into its first part and each kind of writing', () => {
    const tracks = courseTracks('en');
    const sessions = getSessions('en');
    const lessons = getLessons('en');
    const course = tracks.find((t) => t.id === 'course')!;
    expect(course.lessons.length).toBe(sessions.length);
    expect(course.label).toBe(COURSES.course.labels.name.en);
    const intro = tracks.find((t) => t.id === 'study')!;
    expect(intro.label).toBe(COURSES.study.labels.name.en);
    expect(intro.lessons.length).toBe(lessons.filter((l) => !isKindPart(l.part)).length);
    for (const p of KIND_PARTS) {
      const t = tracks.find((x) => x.id === `study-${p}`)!;
      expect(t, p).toBeDefined();
      expect(t.label).toBe(TRACK_META[p].name.en);
      expect(t.lessons.length).toBe(lessons.filter((l) => l.part === p).length);
    }
    // Every lesson of every course is in exactly one track.
    const all = tracks.flatMap((t) => t.lessons.map((l) => l.key));
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(sessions.length + lessons.length);
  });

  it('labels follow the language', () => {
    for (const lang of LANGS) {
      const tracks = courseTracks(lang);
      expect(tracks[0].label).toBe(COURSES.course.labels.name[lang]);
      expect(tracks.find((t) => t.id === 'study-law')!.label).toBe(TRACK_META.law.name[lang]);
    }
  });

  it('doneIn counts only the track’s own lesson keys', () => {
    const law = courseTracks('en').find((t) => t.id === 'study-law')!;
    const keys = new Set([law.lessons[0].key, 'study:1', 'course:1', `${law.lessons[0].key}/x`]);
    expect(doneIn(law, keys)).toBe(1);
  });
});

describe('listLearners', () => {
  it('most recently active first, never-active last; search and pages', async () => {
    const tag = `Sortme${Date.now()}`;
    const a = await person('learner', `${tag} A`);
    const b = await person('learner', `${tag} B`);
    const c = await person('learner', `${tag} C`);
    await done(a.id, 'course:1', '2026-01-01T00:00:00Z');
    await db.query(`INSERT INTO last_visited (user_id, kind, item_key, updated_at) VALUES ($1, 'lesson', 'study:3', '2026-03-01T00:00:00Z')`, [b.id]);
    await done(b.id, 'course:1', '2026-02-01T00:00:00Z');
    const { learners, more } = await listLearners(db, { q: tag.toLowerCase() });
    expect(learners.map((l) => l.id)).toEqual([b.id, a.id, c.id]);
    expect(more).toBe(false);
    expect(new Date(learners[0].last_active!).toISOString()).toBe('2026-03-01T00:00:00.000Z');
    expect(learners[2].last_active).toBeNull();
    const p1 = await listLearners(db, { q: tag, limit: 2 });
    const p2 = await listLearners(db, { q: tag, limit: 2, page: 2 });
    expect(p1.more).toBe(true);
    expect([...p1.learners, ...p2.learners].map((l) => l.id)).toEqual([b.id, a.id, c.id]);
    expect(p2.more).toBe(false);
    expect((await listLearners(db, { q: '%_nobody_%' })).learners).toEqual([]);
  });

  it('cleanPage', () => {
    expect(cleanPage('3')).toBe(3);
    expect(cleanPage('0')).toBe(1);
    expect(cleanPage('-2')).toBe(1);
    expect(cleanPage('x')).toBe(1);
    expect(cleanPage(undefined)).toBe(1);
  });
});

describe('lessonKeysFor and learnerDetail', () => {
  it('reads course lessons per person, and completion only', async () => {
    const a = await person();
    const b = await person();
    await done(a.id, 'course:2', '2026-01-02T00:00:00Z');
    await done(a.id, 'study:15', '2026-01-03T00:00:00Z');
    await done(a.id, 'question:hell', '2026-01-04T00:00:00Z');
    await done(a.id, 'library:roots/praus', '2026-01-05T00:00:00Z');
    await done(a.id, 'practice:lament', '2026-01-06T00:00:00Z');
    await done(a.id, 'follow:creed', '2026-01-07T00:00:00Z');
    await done(b.id, 'course:9', '2026-01-02T00:00:00Z');
    const keys = await lessonKeysFor(db, [a.id, b.id]);
    expect([...keys.get(a.id)!].sort()).toEqual(['course:2', 'study:15']);
    expect([...keys.get(b.id)!]).toEqual(['course:9']);
    expect((await lessonKeysFor(db, [])).size).toBe(0);

    const d = (await learnerDetail(db, a.id))!;
    expect(d.done.map((x) => x.item_key)).toEqual(['library:roots/praus', 'question:hell', 'study:15', 'course:2']);
    expect(new Date(d.lastActive!).toISOString()).toBe('2026-01-07T00:00:00.000Z');
    expect(await learnerDetail(db, 99_999_999)).toBeNull();
  });

  it('lists groups as member, leader and co-leader', async () => {
    const lead = await person('facilitator');
    const a = await person();
    const [g] = await db.query<{ id: number }>(`INSERT INTO cohorts (name, code, facilitator_id) VALUES ('Tuesday', $1, $2) RETURNING id`, [`LP${seq}XYZ`, lead.id]);
    await db.query('INSERT INTO cohort_members (cohort_id, user_id) VALUES ($1, $2)', [g.id, a.id]);
    await db.query('INSERT INTO cohort_leaders (cohort_id, user_id) VALUES ($1, $2)', [g.id, a.id]);
    const roles = (await learnerDetail(db, a.id))!.groups.map((x) => x.role).sort();
    expect(roles).toEqual(['coleader', 'member']);
    expect((await learnerDetail(db, lead.id))!.groups.map((x) => x.role)).toEqual(['leader']);
  });
});

describe('privacy: nothing anyone wrote is read', () => {
  const PRIVATE_TABLES = /\b(notes|notebook_studies|notebook_entries|conversation_requests|practice_log|edit_suggestions|cohort_attendance)\b/;

  it('no query touches notes, the notebook, Talk or practice days, and no secret comes back', async () => {
    const a = await person();
    const secret = `private-${Date.now()}`;
    await db.query('INSERT INTO notes (user_id, item_key, body) VALUES ($1, $2, $3)', [a.id, 'course:2', secret]);
    const [s] = await db.query<{ id: number }>(`INSERT INTO notebook_studies (user_id, passage) VALUES ($1, $2) RETURNING id`, [a.id, secret]);
    await db.query(`INSERT INTO notebook_entries (study_id, field, body) VALUES ($1, 'observe', $2)`, [s.id, secret]);
    await db.query(`INSERT INTO conversation_requests (user_id, name, contact, message) VALUES ($1, 'A', 'a@example.org', $2)`, [a.id, secret]);
    await db.query(`INSERT INTO last_visited (user_id, kind, item_key, step_label) VALUES ($1, 'lesson', 'study:3', $2)`, [a.id, secret]);
    await saveStage(db, a.id, 'following');
    await done(a.id, 'course:2', '2026-01-02T00:00:00Z');

    const seen: string[] = [];
    const spy: Db = { ...db, query: (sql: string, params?: unknown[]) => (seen.push(sql), db.query(sql, params)) } as Db;
    const out = JSON.stringify([await listLearners(spy, {}), [...(await lessonKeysFor(spy, [a.id])).entries()].map(([k, v]) => [k, [...v]]), await learnerDetail(spy, a.id)]);
    expect(seen.length).toBeGreaterThan(0);
    for (const sql of seen) {
      expect(sql, sql).not.toMatch(PRIVATE_TABLES);
      // last_visited is read for its time only, never which lesson or step.
      if (/last_visited/.test(sql)) expect(sql).toMatch(/max\((v\.)?updated_at\)\s+FROM last_visited/);
    }
    expect(out).not.toContain(secret);
    // Their own stage answer is shown to admins on their page only (privacy page, 2026-12-13), never on the list.
    expect((await learnerDetail(db, a.id))!.stage?.stage).toBe('following');
    expect(JSON.stringify(await listLearners(db, {}))).not.toContain('following');
  });

  it('the pages read nothing private either', () => {
    const files = [
      'src/lib/learner-progress.ts',
      'src/lib/learner-tracks.ts',
      'src/app/[lang]/facilitate/learners/page.tsx',
      'src/app/[lang]/facilitate/learners/[id]/page.tsx',
    ].map((f) => readFileSync(path.resolve(__dirname, '..', f), 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, ''));
    for (const src of files) {
      expect(src).not.toMatch(/recentNotes|recentAnswers|notesWithPrefix|practiceDayCount|@\/lib\/notebook|@\/lib\/journey/);
      expect(src).not.toMatch(/FROM (notes|notebook_\w+|conversation_requests|practice_log)\b/);
    }
  });
});

describe('who may open it', () => {
  const settle = async (p: unknown) => {
    try {
      await p;
      return 'allow';
    } catch (e) {
      const m = (e as Error).message;
      if (m === 'NEXT_NOT_FOUND' || m === 'NEXT_REDIRECT') return 'deny';
      throw e;
    }
  };
  const open = async (role: 'learner' | 'facilitator' | 'admin' | null, target: number) => {
    jar.clear();
    if (role) jar.set(SESSION_COOKIE, await createSession(db, (await person(role)).id, 'vitest'));
    const List = (await import('@/app/[lang]/facilitate/learners/page')).default;
    const One = (await import('@/app/[lang]/facilitate/learners/[id]/page')).default;
    return [await settle(List({ searchParams: Promise.resolve({}) })), await settle(One({ params: Promise.resolve({ id: String(target) }) }))];
  };

  it('admins only: a facilitator, a learner and a visitor are refused', async () => {
    const target = (await person()).id;
    expect(await open('admin', target)).toEqual(['allow', 'allow']);
    expect(await open('facilitator', target)).toEqual(['deny', 'deny']);
    expect(await open('learner', target)).toEqual(['deny', 'deny']);
    expect(await open(null, target)).toEqual(['deny', 'deny']);
  });

  it('an unknown or malformed id is a 404 for an admin too', async () => {
    jar.clear();
    jar.set(SESSION_COOKIE, await createSession(db, (await person('admin')).id, 'vitest'));
    const One = (await import('@/app/[lang]/facilitate/learners/[id]/page')).default;
    for (const id of ['99999999', 'abc', '0', '1;DROP']) {
      await expect(One({ params: Promise.resolve({ id }) })).rejects.toThrow('NEXT_NOT_FOUND');
    }
  });
});
