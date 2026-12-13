import { describe, expect, it } from 'vitest';
import { getLessons } from '@/lib/study';
import { KIND_TRACKS, kindsOpen, nextBasics, TRACK_META, TRACKS, trackOf } from '@/lib/study-tracks';
import { gateFor } from '@/lib/access';
import { isStaticPublic } from '@/lib/public-cache';

/**
 * The reading courses (2026-12-12): On Its Own Terms, then six kinds-of-writing courses that open
 * once it is finished. Lesson numbers and progress keys never moved.
 */
const lessons = getLessons('en');
const basics = lessons.filter((l) => l.track === 'basics');
const allBasics = new Set(basics.map((l) => `study:${l.n}`));

describe('the reading courses', () => {
  it('puts Parts 0 to 4 in On Its Own Terms and each kind of writing in its own course', () => {
    expect(basics.map((l) => l.n)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    for (const k of KIND_TRACKS) {
      const ls = lessons.filter((l) => l.track === k);
      expect(ls.length, k).toBeGreaterThan(0);
      expect(ls.every((l) => l.part === k)).toBe(true);
      // Each course numbers its own lessons from 1.
      expect(ls.map((l) => l.trackPos)).toEqual(ls.map((_, i) => i + 1));
    }
    expect(trackOf('observe')).toBe('basics');
    expect(trackOf('letter')).toBe('letter');
  });

  it('keeps every lesson number unique, so saved progress keys still point at the same lesson', () => {
    expect(new Set(lessons.map((l) => l.n)).size).toBe(lessons.length);
  });

  it('names every course in every language, with no em dashes', () => {
    for (const t of TRACKS)
      for (const lang of ['en', 'es', 'pt'] as const) {
        expect(TRACK_META[t].name[lang], `${t} ${lang}`).toBeTruthy();
        expect(TRACK_META[t].kicker[lang]).toBeTruthy();
        expect(TRACK_META[t].name[lang]).not.toContain('—');
      }
    expect(TRACK_META.basics.name.en).toBe('On Its Own Terms');
    expect(TRACK_META.law.name.en).toBe('Rescue Before Rules');
  });

  it('opens the six only after On Its Own Terms is finished', () => {
    const learner = { role: 'learner' };
    expect(kindsOpen(null, allBasics, lessons)).toBe(false);
    expect(kindsOpen(learner, new Set(), lessons)).toBe(false);
    const allButOne = new Set([...allBasics].slice(1));
    expect(kindsOpen(learner, allButOne, lessons)).toBe(false);
    expect(nextBasics(lessons, allButOne)?.n).toBe(1);
    expect(kindsOpen(learner, allBasics, lessons)).toBe(true);
    expect(nextBasics(lessons, allBasics)).toBeUndefined();
  });

  it('keeps open what a reader already started before the lock, and opens all for leaders', () => {
    expect(kindsOpen({ role: 'learner' }, new Set(['study:15']), lessons)).toBe(true);
    expect(kindsOpen({ role: 'facilitator' }, new Set(), lessons)).toBe(true);
    expect(kindsOpen({ role: 'admin' }, new Set(), lessons)).toBe(true);
  });

  it('serves each course home publicly and cached, like the study index', () => {
    for (const k of KIND_TRACKS) {
      expect(gateFor(TRACK_META[k].path)).toBeNull();
      expect(isStaticPublic(TRACK_META[k].path)).toBe(true);
    }
  });
});
