import { beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createUser } from '@/lib/auth';
import { cleanStep, itemHref, kindOf, lastVisits, pickUp, recordStep, recordVisit, type LastVisit } from '@/lib/last-visited';

/** The last-visited store behind the member home's "Pick up where you left off". */
const step = (id: string, index: number, label = 'Read the text') => ({ id, index, label, lang: 'en' as const });

describe('last visited: keys and steps', () => {
  it('keeps a place only for lessons and Library articles', () => {
    expect(kindOf('course:3')).toBe('lesson');
    expect(kindOf('study:14')).toBe('lesson');
    expect(kindOf('library:roots/praus')).toBe('library');
    for (const bad of ['question:hell', 'course:0', 'course:x', 'library:../x', '', 42, null]) expect(kindOf(bad)).toBeNull();
  });
  it('refuses steps that are not ours, and trims long labels', () => {
    expect(cleanStep(step('the-question', 0))).toEqual(step('the-question', 0));
    expect(cleanStep({ id: '<script>', index: 0, label: 'x', lang: 'en' })).toBeNull();
    expect(cleanStep({ id: 'ok', index: -1, label: 'x', lang: 'en' })).toBeNull();
    expect(cleanStep({ id: 'ok', index: 1.5, label: 'x', lang: 'en' })).toBeNull();
    expect(cleanStep({ id: 'ok', index: 1, label: '  ', lang: 'en' })).toBeNull();
    expect(cleanStep({ id: 'ok', index: 1, label: 'x', lang: 'fr' })).toBeNull();
    expect(cleanStep({ id: 'ok', index: 1, label: 'a'.repeat(500), lang: 'es' })?.label).toHaveLength(120);
  });
  it('turns keys back into links', () => {
    expect(itemHref('course:4')).toBe('/course/4');
    expect(itemHref('study:2')).toBe('/study/2');
    expect(itemHref('library:roots/praus')).toBe('/library/roots/praus');
  });
});

describe('last visited: the store', () => {
  let db: Db;
  let a: number;
  let b: number;
  beforeEach(async () => {
    db = await createTestDb();
    a = (await createUser(db, { email: 'a@example.test', name: 'A', password: 'long enough password' })).id;
    b = (await createUser(db, { email: 'b@example.test', name: 'B', password: 'long enough password' })).id;
  });

  it('starts empty', async () => {
    expect(await lastVisits(db, a)).toEqual({});
  });

  it('records the lesson and the article in separate slots, per person', async () => {
    await recordVisit(db, a, 'course:3');
    await recordVisit(db, a, 'library:roots/praus');
    await recordVisit(db, b, 'study:2');
    const mine = await lastVisits(db, a);
    expect(mine.lesson?.itemKey).toBe('course:3');
    expect(mine.library?.itemKey).toBe('library:roots/praus');
    expect((await lastVisits(db, b)).lesson?.itemKey).toBe('study:2');
    expect((await lastVisits(db, b)).library).toBeUndefined();
  });

  it('keeps the step when the same lesson is opened again, and drops it for a different one', async () => {
    await recordVisit(db, a, 'course:3');
    await recordStep(db, a, 'course:3', step('read-the-text', 2));
    await recordVisit(db, a, 'course:3');
    expect((await lastVisits(db, a)).lesson?.step).toEqual(step('read-the-text', 2));
    await recordVisit(db, a, 'study:5');
    const now = (await lastVisits(db, a)).lesson;
    expect(now?.itemKey).toBe('study:5');
    expect(now?.step).toBeNull();
  });

  it('a step moves the slot to its lesson; articles and junk are refused', async () => {
    await recordVisit(db, a, 'course:1');
    expect(await recordStep(db, a, 'study:4', step('observe', 1))).toBe(true);
    expect((await lastVisits(db, a)).lesson).toMatchObject({ itemKey: 'study:4', step: step('observe', 1) });
    expect(await recordStep(db, a, 'library:roots/praus', step('x', 0))).toBe(false);
    expect(await recordStep(db, a, 'course:2', { id: 'BAD ID', index: 0, label: 'x', lang: 'en' })).toBe(false);
    expect(await recordVisit(db, a, 'question:hell')).toBe(false);
    expect((await lastVisits(db, a)).lesson?.itemKey).toBe('study:4');
  });

  it('goes away with the account', async () => {
    await recordVisit(db, a, 'course:2');
    await db.query('DELETE FROM users WHERE id = $1', [a]);
    expect((await db.query('SELECT 1 FROM last_visited WHERE user_id = $1', [a])).length).toBe(0);
  });
});

describe('pick up where you left off', () => {
  const totals = { course: 13, study: 14 };
  const visit = (itemKey: string, s: LastVisit['step'] = null): LastVisit => ({ itemKey, step: s, updatedAt: '' });

  it('a new member starts at the beginning, never a page of zeros', () => {
    expect(pickUp(undefined, new Set(), totals)).toEqual({ mode: 'start' });
    // Notes or a question read don't count as having started a course.
    expect(pickUp(undefined, new Set(['question:hell']), totals)).toEqual({ mode: 'start' });
  });

  it('resumes the last lesson at its step', () => {
    expect(pickUp(visit('course:4', step('the-text', 3)), new Set(['course:1', 'course:2', 'course:3']), totals)).toMatchObject({
      mode: 'resume', itemKey: 'course:4', n: 4, href: '/course/4#the-text', step: { label: 'Read the text' },
    });
    expect(pickUp(visit('study:2'), new Set(), totals)).toMatchObject({ mode: 'resume', href: '/study/2', step: null });
  });

  it('after finishing the last one, offers the next open item in that course', () => {
    expect(pickUp(visit('course:4'), new Set(['course:1', 'course:2', 'course:3', 'course:4']), totals)).toMatchObject({ mode: 'next', itemKey: 'course:5' });
    // A skipped session earlier on comes round again once the end is reached.
    const allButTwo = new Set(Array.from({ length: 13 }, (_, i) => `course:${i + 1}`).filter((k) => k !== 'course:2'));
    expect(pickUp(visit('course:13'), allButTwo, totals)).toMatchObject({ mode: 'next', itemKey: 'course:2' });
  });

  it('moves to the other course when one is finished, and says so when both are', () => {
    const course = Array.from({ length: 13 }, (_, i) => `course:${i + 1}`);
    const study = Array.from({ length: 14 }, (_, i) => `study:${i + 1}`);
    expect(pickUp(visit('course:13'), new Set(course), totals)).toMatchObject({ mode: 'next', itemKey: 'study:1' });
    expect(pickUp(visit('study:14'), new Set([...course, ...study]), totals)).toEqual({ mode: 'finished' });
  });

  it('with progress but no recorded visit, picks the course they have been working in', () => {
    expect(pickUp(undefined, new Set(['course:1']), totals)).toMatchObject({ mode: 'next', itemKey: 'course:2' });
    expect(pickUp(undefined, new Set(['study:1', 'study:2']), totals)).toMatchObject({ mode: 'next', itemKey: 'study:3' });
  });

  it('ignores an article as the last visit for the course card', () => {
    expect(pickUp(visit('library:roots/praus'), new Set(), totals)).toEqual({ mode: 'start' });
  });
});
