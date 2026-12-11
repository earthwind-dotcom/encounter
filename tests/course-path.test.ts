import { describe, expect, it } from 'vitest';
import { currentIn, journeyStates, pathStates } from '@/lib/learner-home';
import { pickUp } from '@/lib/last-visited';

/** The course path's stop states on /course and /study (layout L3). */
const course = Array.from({ length: 13 }, (_, i) => i + 1);
const study = Array.from({ length: 19 }, (_, i) => i + 1);
const totals = { course: 13, study: 19 };

describe('course path: stop states', () => {
  it('a member with sessions 1-2 done is here at 3, with 4 up next and the rest ahead', () => {
    const s = pathStates(course, new Set(['course:1', 'course:2']), null, 'course');
    expect([s[1], s[2], s[3], s[4], s[5], s[13]]).toEqual(['done', 'done', 'here', 'next', 'ahead', 'ahead']);
  });

  it('a new member starts at 1 with 2 up next', () => {
    const s = pathStates(study, new Set(), null, 'study');
    expect([s[1], s[2], s[3]]).toEqual(['here', 'next', 'ahead']);
  });

  it('follows the Continue card, and "next" skips stops already done', () => {
    const s = pathStates(course, new Set(['course:1', 'course:6']), 5, 'course');
    expect([s[1], s[2], s[5], s[6], s[7]]).toEqual(['done', 'ahead', 'here', 'done', 'next']);
  });

  it('never wraps "next" back to an earlier stop', () => {
    const s = pathStates(course, new Set(course.filter((n) => n !== 2 && n !== 13).map((n) => `course:${n}`)), 13, 'course');
    expect(s[13]).toBe('here');
    expect(s[2]).toBe('ahead');
    expect(Object.values(s)).not.toContain('next');
  });

  it('has no here and no next when every stop is done', () => {
    const s = pathStates(course, new Set(course.map((n) => `course:${n}`)), null, 'course');
    expect(Object.values(s).every((v) => v === 'done')).toBe(true);
  });

  it('reads only its own track: study progress does not move the course path', () => {
    const s = pathStates(course, new Set(['study:1', 'study:2']), null, 'course');
    expect(s[1]).toBe('here');
    expect(journeyStates(study, new Set(['study:1']), null, 'study')[2]).toBe('here');
  });

  it('ignores a current item that is not on this path', () => {
    expect(pathStates(course, new Set(), 40, 'course')[1]).toBe('here');
  });
});

describe('course path: where the Continue card points', () => {
  it('takes the pick-up item only for its own track', () => {
    const done = new Set(['course:1', 'course:2']);
    const last = { itemKey: 'course:3', step: null, updatedAt: '2026-12-10' };
    const target = pickUp(last, done, totals);
    expect(currentIn(target, 'course')).toBe(3);
    expect(currentIn(target, 'study')).toBeNull();
  });

  it('is null for a brand-new member and when both courses are finished', () => {
    expect(currentIn(pickUp(undefined, new Set(), totals), 'course')).toBeNull();
    expect(currentIn({ mode: 'finished' }, 'study')).toBeNull();
  });
});
