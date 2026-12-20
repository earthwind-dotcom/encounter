import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, expectTypeOf, it } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createUser } from '@/lib/auth';
import { cohortProgress, createCohort, joinCohort } from '@/lib/cohorts';
import { COURSE_IDS, COURSE_KEY, COURSES, courseHref, courseKey, coursePrefix, isCourseId, isItemKey, ITEM_KEY, OTHER_ITEM_KINDS, parseCourseKey } from '@/lib/courses';
import { COURSE_CONTENT, courseOrder, courseOrders } from '@/lib/courses-content';
import { GROUP_COURSE_IDS, GROUP_COURSES, progressPrefix } from '@/lib/group-course';
import { groupUnits } from '@/lib/group-units';
import { homeProgress } from '@/lib/learner-home';
import { itemHref, kindOf, pickUp } from '@/lib/last-visited';
import { getSessions } from '@/lib/content';
import { getLessons } from '@/lib/study';
import { LANGS, type Lang as AppLang } from '@/lib/i18n';
import type { Lang as LmsLang } from '@/components/lms/types';

/**
 * The course registry (F113 F186): one table of courses that progress keys, "pick up", the home's
 * rings and groups all read, and the LMS boundary that keeps src/components/lms reusable.
 */

const ROOT = path.resolve(__dirname, '..');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');

describe('the registry', () => {
  it('has The Course and Reading the Bible Well, each with every label in every language', () => {
    expect(COURSE_IDS).toEqual(['course', 'study']);
    for (const c of COURSE_IDS) {
      expect(COURSES[c].keyPrefix).toMatch(/^[a-z]+$/);
      expect(COURSES[c].finishHref.startsWith(`${COURSES[c].basePath}/`)).toBe(true);
      for (const words of Object.values(COURSES[c].labels)) for (const l of LANGS) expect(words[l], `${c} ${l}`).toBeTruthy();
    }
    // Prefixes never clash with each other or with the other kinds of progress key.
    const prefixes = COURSE_IDS.map((c) => COURSES[c].keyPrefix);
    expect(new Set([...prefixes, ...OTHER_ITEM_KINDS]).size).toBe(prefixes.length + OTHER_ITEM_KINDS.length);
  });

  it('builds and reads lesson keys and pages', () => {
    expect(courseKey('course', 5)).toBe('course:5');
    expect(courseKey('study', 20)).toBe('study:20');
    expect(coursePrefix('study')).toBe('study:');
    expect(courseHref('study', 20)).toBe('/study/20');
    expect(parseCourseKey('study:20')).toEqual({ course: 'study', n: 20 });
    expect(parseCourseKey('course:13')).toEqual({ course: 'course', n: 13 });
    for (const bad of ['course:0', 'course:05', 'course:1/reflect/x', 'course:first-impression', 'video:12', 'question:hell', 'study:', 7, null]) expect(parseCourseKey(bad), String(bad)).toBeNull();
    expect(isCourseId('study')).toBe(true);
    expect(isCourseId('toString')).toBe(false);
    expect(COURSE_KEY.test('study:36')).toBe(true);
  });

  it('has a content adapter for every course, whose units use the registry keys and pages', () => {
    expect(Object.keys(COURSE_CONTENT).sort()).toEqual([...COURSE_IDS].sort());
    for (const c of COURSE_IDS) {
      const units = COURSE_CONTENT[c].units('en');
      expect(units.length).toBeGreaterThan(0);
      for (const u of units) {
        expect(u.key).toBe(courseKey(c, u.n));
        expect(u.href).toBe(courseHref(c, u.n));
      }
      expect(courseOrder(c, 'en')).toEqual(units.map((u) => u.n));
      // The outline's lessons are the same lessons, keyed the same way.
      const outline = COURSE_CONTENT[c].outline('en', new Set([courseKey(c, units[0].n)]));
      const ids = outline.flatMap((m) => m.lessons.map((l) => l.id));
      expect(new Set(ids)).toEqual(new Set(units.map((u) => u.key)));
      expect(outline.flatMap((m) => m.lessons).find((l) => l.id === courseKey(c, units[0].n))?.done).toBe(true);
    }
    expect(courseOrder('course', 'en')).toEqual(getSessions('en').map((s) => s.n));
    expect(courseOrder('study', 'en')).toEqual(getLessons('en').map((l) => l.n));
    expect(courseOrders('es')).toEqual({ course: courseOrder('course', 'es'), study: courseOrder('study', 'es') });
  });
});

describe('ITEM_KEY: what the progress, practice and note actions accept', () => {
  it('accepts every course lesson and sub-key, and the other kinds', () => {
    for (const k of [
      'course:1',
      'course:13',
      'study:36',
      'course:3/reflect/why-it-matters',
      'course:first-impression',
      'study:changed',
      'question:hell',
      'library:roots/praus',
      'practice:lament',
      'follow:first-weeks/creed',
      'leader:first-night/the-night',
    ])
      expect(isItemKey(k), k).toBe(true);
  });

  it('rejects unknown kinds, empty slugs, capitals, spaces and anything too long', () => {
    for (const k of ['video:12', 'notes:1', 'course:', 'course', 'Course:1', 'course:1 ', 'course:a b', 'course:<x>', `study:${'a'.repeat(81)}`, '', 12, null, undefined]) expect(isItemKey(k), String(k)).toBe(false);
  });

  it('is built from the registry, so a new course prefix is accepted with no change to the actions', () => {
    for (const c of COURSE_IDS) expect(ITEM_KEY.source).toContain(COURSES[c].keyPrefix);
    const actions = read('src/app/actions.ts');
    expect(actions).not.toMatch(/const ITEM_KEY/);
    expect(actions.match(/!isItemKey\(itemKey\)/g)?.length).toBe(3);
  });
});

describe('everything else reads the registry', () => {
  it('"pick up where you left off" keeps a place in any course', () => {
    for (const c of COURSE_IDS) {
      expect(kindOf(courseKey(c, 2))).toBe('lesson');
      expect(itemHref(courseKey(c, 2))).toBe(courseHref(c, 2));
    }
    expect(kindOf('video:2')).toBeNull();
    const totals = { course: 3, study: [1, 20, 2] };
    // Finished every session: walks on into the study, in course order.
    const done = new Set(['course:1', 'course:2', 'course:3', 'study:1']);
    expect(pickUp({ itemKey: 'course:3', step: null, updatedAt: '' }, done, totals)).toMatchObject({ mode: 'next', track: 'study', n: 20, href: '/study/20' });
    expect(pickUp(undefined, new Set(['study:1']), totals)).toMatchObject({ mode: 'next', track: 'study', n: 20 });
    expect(pickUp(undefined, new Set(), totals)).toEqual({ mode: 'start' });
    expect(pickUp(undefined, new Set([...done, 'study:20', 'study:2']), totals)).toEqual({ mode: 'finished' });
  });

  it('the home progress rings count each course from its own keys', () => {
    const rings = homeProgress(['course:1', 'course:2', 'course:99', 'study:20', 'study:x', 'practice:lament'], { course: 13, study: [1, 20, 2] });
    expect(Object.keys(rings)).toEqual(COURSE_IDS);
    expect(rings.course).toMatchObject({ done: 2, total: 13 });
    expect(rings.study).toMatchObject({ done: 1, total: 3, percent: 33 });
  });

  it('groups can run every course in the registry, with its prefix and words', () => {
    // Plus the six kinds-of-writing courses, which share the study's lessons (tests/group-course.test.ts).
    expect(GROUP_COURSE_IDS.slice(0, COURSE_IDS.length)).toEqual(COURSE_IDS);
    for (const c of COURSE_IDS) {
      expect(progressPrefix(c)).toBe(coursePrefix(c));
      expect(GROUP_COURSES[c].name).toBe(COURSES[c].labels.name);
      if (c !== 'study') expect(groupUnits(c, 'en')).toEqual(COURSE_CONTENT[c].units('en'));
    }
  });

  it('member home and the course milestone page no longer hard-code course keys', () => {
    for (const f of ['src/components/home/member-home.tsx', 'src/app/[lang]/course/complete/page.tsx']) {
      const src = read(f);
      expect(src, f).not.toMatch(/LIKE 'course:%'|`course:\$\{/);
    }
    expect(read('src/components/home/member-home.tsx')).toMatch(/COURSE_IDS\.map\(\(id\) => \(\s*<ProgressRing/);
  });
});

describe('group progress per course', () => {
  let db: Db;
  let seq = 0;
  beforeAll(async () => {
    db = await createTestDb();
  }, 60_000);
  const person = (role: 'learner' | 'facilitator' = 'learner') => createUser(db, { email: `reg-${++seq}@example.org`, name: `Reg ${seq}`, password: 'long enough pw', role });

  it("each group's grid reads only its own course's lessons", async () => {
    const fac = await person('facilitator');
    const member = await person();
    for (const k of ['course:1', 'course:2', 'study:1', 'study:20', 'question:hell', 'course:first-impression']) await db.query('INSERT INTO progress (user_id, item_key) VALUES ($1, $2)', [member.id, k]);
    for (const c of COURSE_IDS) {
      const g = await createCohort(db, `Reg ${c}`, fac.id, null, c);
      await joinCohort(db, member.id, g.code);
      const [row] = await cohortProgress(db, g.id, c);
      expect(row.user_id).toBe(member.id);
      expect([...row.done].sort((a, b) => a - b), c).toEqual(c === 'course' ? [1, 2] : [1]);
    }
  });
});

describe('the LMS boundary (F186)', () => {
  const files = (dir: string): string[] =>
    readdirSync(path.join(ROOT, dir)).flatMap((f) => {
      const rel = path.join(dir, f);
      return statSync(path.join(ROOT, rel)).isDirectory() ? files(rel) : /\.tsx?$/.test(f) ? [rel] : [];
    });

  it('no LMS component imports the host app or its i18n', () => {
    for (const f of files('src/components/lms')) expect(read(f), f).not.toMatch(/from '@\/app(\/|')|from '@\/lib\/i18n'/);
  });

  it('eslint holds the line', () => {
    const cfg = read('eslint.config.mjs');
    expect(cfg).toContain('"src/components/lms/**"');
    expect(cfg).toMatch(/no-restricted-imports[\s\S]*"@\/app\/\*"[\s\S]*"@\/lib\/i18n"/);
  });

  it("the LMS Lang is the host's Lang", () => {
    expectTypeOf<LmsLang>().toEqualTypeOf<AppLang>();
  });

  it('the README names the registry as the one place a course plugs in', () => {
    const readme = read('src/components/lms/README.md');
    expect(readme).toContain('src/lib/courses.ts');
    expect(readme).not.toMatch(/Copy the app/);
  });
});
