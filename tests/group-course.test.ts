import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, migrate, type Db } from '@/lib/db';
import { MIGRATIONS } from '@/lib/migrations';
import { createUser } from '@/lib/auth';
import { cohortForFacilitator, cohortInvite, cohortProgress, cohortsForFacilitator, cohortsForMember, createCohort, joinCohort, setCohortCourse } from '@/lib/cohorts';
import { asGroupCourse, GROUP_COURSES, GROUP_COURSE_IDS, isGroupCourse, progressPrefix, suggestedUnitIndex, unitNumber } from '@/lib/group-course';
import { GROUP_COURSE_COPY, MOVE_NAMES, RBW_LEADER_NOTES } from '@/lib/group-course-copy';
import { groupUnits, lessonMoves } from '@/lib/group-units';
import { getLessons, KIND_PARTS, MOVES, STUDY_PARTS, type StudyPart } from '@/lib/study';
import { getSessions } from '@/lib/content';
import { GROUP_PRIVACY, GROUP_PRIVACY_STUDY, groupPrivacy } from '@/lib/join';
import { LANGS } from '@/lib/i18n';

/**
 * Groups can run Reading the Bible Well (F113 F186): cohorts.course (migration 15), the registry,
 * progress per course, the lesson units for the leader's "this week" page, and the leader notes.
 */

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

let seq = 0;
const user = (role: 'learner' | 'facilitator' | 'admin' = 'learner') =>
  createUser(db, { email: `gc-${++seq}@example.org`, name: `Person ${seq}`, password: 'long enough pw', role });

describe('migration 15: cohorts.course', () => {
  it('is migration 15, and safe to run twice', async () => {
    const m = MIGRATIONS.find((x) => x.id === 15)!;
    expect(m.sql).toMatch(/ADD COLUMN IF NOT EXISTS course text NOT NULL DEFAULT 'course'/);
    await db.exec(m.sql);
    await db.exec(m.sql);
    await migrate(db);
    expect((await db.query<{ id: number }>('SELECT id FROM schema_migrations WHERE id = 15')).length).toBe(1);
  });

  it('gives a group made the old way The Course, and refuses an unknown course', async () => {
    const fac = await user('facilitator');
    const [{ id }] = await db.query<{ id: number }>(`INSERT INTO cohorts (name, code, facilitator_id) VALUES ('Old way', 'OLDWAY', $1) RETURNING id`, [fac.id]);
    expect((await db.query<{ course: string }>('SELECT course FROM cohorts WHERE id = $1', [id]))[0].course).toBe('course');
    await expect(db.query(`UPDATE cohorts SET course = 'video' WHERE id = $1`, [id])).rejects.toThrow();
  });
});

describe('the registry', () => {
  it('has The Course and Reading the Bible Well, with their progress prefixes', () => {
    expect(GROUP_COURSE_IDS).toEqual(['course', 'study']);
    expect(progressPrefix('course')).toBe('course:');
    expect(progressPrefix('study')).toBe('study:');
    expect(unitNumber('study', 'study:20')).toBe(20);
    expect(unitNumber('study', 'course:3')).toBeNull();
    expect(unitNumber('study', 'study:notebook')).toBeNull();
    expect(isGroupCourse('study')).toBe(true);
    expect(isGroupCourse('video')).toBe(false);
    expect(asGroupCourse('nonsense')).toBe('course');
    for (const c of GROUP_COURSE_IDS) for (const l of LANGS) expect(GROUP_COURSES[c].name[l]).toBeTruthy();
  });
});

describe('a group that runs Reading the Bible Well', () => {
  it('is created with its course, and the leader sees lesson progress only, never notes or notebook', async () => {
    const fac = await user('facilitator');
    const member = await user();
    const g = await createCohort(db, 'Readers', fac.id, null, 'study');
    expect(g.course).toBe('study');
    expect((await joinCohort(db, member.id, g.code))?.course).toBe('study');
    await db.query(`INSERT INTO progress (user_id, item_key) VALUES ($1, 'study:1'), ($1, 'study:35'), ($1, 'course:3'), ($1, 'question:hell')`, [member.id]);
    await db.query(`INSERT INTO notes (user_id, item_key, body) VALUES ($1, 'study:1', 'my secret note')`, [member.id]);
    const p = await cohortProgress(db, g.id, 'study');
    expect(p).toEqual([expect.objectContaining({ user_id: member.id, done: expect.arrayContaining([1, 35]) })]);
    expect(p[0].done).toHaveLength(2);
    expect(JSON.stringify(p)).not.toContain('secret');
    // The Course's grid for the same people reads only course keys.
    expect((await cohortProgress(db, g.id, 'course'))[0].done).toEqual([3]);
    expect((await cohortsForMember(db, member.id))[0].course).toBe('study');
    expect((await cohortInvite(db, g.code))?.course).toBe('study');
  });

  it('can switch course; members keep their own progress', async () => {
    const fac = await user('facilitator');
    const member = await user();
    const g = await createCohort(db, 'Switchers', fac.id);
    expect(g.course).toBe('course');
    await joinCohort(db, member.id, g.code);
    await db.query(`INSERT INTO progress (user_id, item_key) VALUES ($1, 'course:2'), ($1, 'study:4')`, [member.id]);
    await setCohortCourse(db, g.id, 'study');
    const mine = (await cohortsForFacilitator(db, fac)).find((c) => c.id === g.id)!;
    expect(mine.course).toBe('study');
    expect((await cohortProgress(db, g.id, mine.course))[0].done).toEqual([4]);
    expect((await db.query('SELECT 1 FROM progress WHERE user_id = $1', [member.id])).length).toBe(2);
  });

  it('opens a group only for its leader or an admin', async () => {
    const fac = await user('facilitator');
    const other = await user('facilitator');
    const admin = await user('admin');
    const g = await createCohort(db, 'Mine', fac.id, null, 'study');
    expect((await cohortForFacilitator(db, fac, g.id))?.course).toBe('study');
    expect(await cohortForFacilitator(db, admin, g.id)).not.toBeNull();
    expect(await cohortForFacilitator(db, other, g.id)).toBeNull();
    expect(await cohortForFacilitator(db, fac, -1)).toBeNull();
  });

  it("never reads anyone's notes, notebook, stage or practices", () => {
    const src = readFileSync(path.resolve(__dirname, '../src/lib/cohorts.ts'), 'utf8');
    expect(src).not.toMatch(/\b(FROM|JOIN)\s+(journey_stage|notes|notebook_\w+|last_visited|practice_log)\b/i);
  });
});

describe('the lesson units', () => {
  it('lists every lesson in course order, with Part 5 kinds and Prophecy', () => {
    const units = groupUnits('study', 'en');
    const lessons = getLessons('en');
    expect(units.map((u) => u.n)).toEqual(lessons.map((l) => l.n));
    expect(units.map((u) => u.pos)).toEqual(lessons.map((_, i) => i + 1));
    const parts = [...new Set(units.map((u) => u.section.id))];
    expect(parts).toEqual(Object.keys(STUDY_PARTS).filter((p) => lessons.some((l) => l.part === p)));
    for (const k of KIND_PARTS) expect(parts).toContain(k);
    expect(units.every((u) => u.key === `study:${u.n}` && u.href === `/study/${u.n}`)).toBe(true);
  });

  it("gives each lesson its steps, its part's leader note and its own notebook questions", () => {
    for (const lang of LANGS) {
      const units = groupUnits('study', lang);
      for (const u of units) {
        const l = getLessons(lang).find((x) => x.n === u.n)!;
        expect(u.moves).toEqual(lessonMoves(l.part, l.move));
        expect(u.leaderNote).toBe(RBW_LEADER_NOTES[l.part][lang]);
        expect(u.prompts.map((p) => p.q)).toEqual(l.notebook.map((f) => f.label));
      }
    }
    const byN = new Map(groupUnits('study', 'en').map((u) => [u.n, u]));
    expect(byN.get(3)!.moves).toEqual(['observe']);
    expect(byN.get(20)!.moves).toEqual(['investigate']);
    expect(byN.get(35)!.moves).toEqual([...MOVES]);
    expect(byN.get(1)!.moves).toEqual([]);
  });

  it('keeps The Course as its sessions, in order', () => {
    const units = groupUnits('course', 'en');
    expect(units).toHaveLength(getSessions('en').length);
    expect(units[0]).toMatchObject({ n: 1, pos: 1, key: 'course:1', href: '/course/1', moves: [], prompts: [] });
  });
});

describe('this week', () => {
  const units = [{ n: 1 }, { n: 2 }, { n: 3 }, { n: 20 }];
  it('follows the start date, one unit a week, inside the course', () => {
    expect(suggestedUnitIndex(units, [], '2026-12-01', '2026-12-01')).toBe(0);
    expect(suggestedUnitIndex(units, [], '2026-12-01', '2026-12-08')).toBe(1);
    expect(suggestedUnitIndex(units, [], '2026-12-01', '2026-12-14')).toBe(1);
    expect(suggestedUnitIndex(units, [], '2026-01-01', '2026-12-14')).toBe(3);
  });
  it('without a start date (or before it), is the first unit most of the group has not done', () => {
    const members = [{ done: [1, 2] }, { done: [1, 2, 3] }, { done: [1] }];
    expect(suggestedUnitIndex(units, members, null, '2026-12-11')).toBe(2);
    expect(suggestedUnitIndex(units, members, '2027-01-01', '2026-12-11')).toBe(2);
    expect(suggestedUnitIndex(units, [], null, '2026-12-11')).toBe(0);
    expect(suggestedUnitIndex(units, [{ done: [1, 2, 3, 20] }], null, '2026-12-11')).toBe(3);
  });
});

describe('leader notes and copy', () => {
  it('has a note for every part, in every language, plain and without em dashes', () => {
    for (const part of Object.keys(STUDY_PARTS) as StudyPart[]) {
      for (const lang of LANGS) {
        const note = RBW_LEADER_NOTES[part][lang];
        expect(note.length, `${part} ${lang}`).toBeGreaterThan(80);
        expect(note.length, `${part} ${lang}`).toBeLessThan(520);
        expect(note).not.toMatch(/—/);
      }
    }
    for (const table of [GROUP_COURSE_COPY, MOVE_NAMES]) for (const v of Object.values(table)) for (const lang of LANGS) expect(v[lang]).toBeTruthy();
  });

  it('tells a member of a Reading the Bible Well group that the leader sees lessons, not sessions', () => {
    for (const lang of LANGS) {
      expect(groupPrivacy('course', lang)).toBe(GROUP_PRIVACY[lang]);
      expect(groupPrivacy('study', lang)).toBe(GROUP_PRIVACY_STUDY[lang]);
    }
    expect(GROUP_PRIVACY_STUDY.en).toMatch(/lessons/);
    expect(GROUP_PRIVACY_STUDY.en).toMatch(/notebook/);
  });
});
