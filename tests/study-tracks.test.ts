import { describe, expect, it } from 'vitest';
import { getLessons } from '@/lib/study';
import { basicsDone, KIND_TRACKS, nextBasics, openLessonNumbers, openTracks, trackOpen, type KindTrack, TRACK_META, TRACKS, trackOf } from '@/lib/study-tracks';
import { gateFor } from '@/lib/access';
import { isStaticPublic } from '@/lib/public-cache';
import { lhref } from '@/lib/lang-url';

/**
 * The reading courses (2026-12-12): On Its Own Terms, then six kinds-of-writing courses, each
 * read with a group (2026-12-19). Lesson numbers and progress keys never moved.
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

  const none = new Set<KindTrack>();
  const learner = { role: 'learner' };

  it('opens each of the six to the people in a group that runs it, and only that one', () => {
    const law = new Set<KindTrack>(['law']);
    expect(trackOpen('law', learner, new Set(), lessons, law)).toBe(true);
    expect(trackOpen('story', learner, new Set(), lessons, law)).toBe(false);
    expect([...openTracks(learner, new Set(), lessons, law)]).toEqual(['law']);
    expect(trackOpen('law', null, allBasics, lessons, law)).toBe(false);
  });

  it('keeps On Its Own Terms open to every member; finishing it lets them join a group, not skip one', () => {
    expect(trackOpen('basics', learner, new Set(), lessons, none)).toBe(true);
    const allButOne = new Set([...allBasics].slice(1));
    expect(basicsDone(lessons, allButOne)).toBe(false);
    expect(nextBasics(lessons, allButOne)?.n).toBe(1);
    expect(basicsDone(lessons, allBasics)).toBe(true);
    expect(nextBasics(lessons, allBasics)).toBeUndefined();
    expect(openTracks(learner, allBasics, lessons, none).size).toBe(0);
  });

  it('keeps open a course a reader has started, and opens all for leaders', () => {
    expect([...openTracks(learner, new Set(['study:20']), lessons, none)]).toEqual(['law']);
    for (const role of ['facilitator', 'admin']) expect([...openTracks({ role }, new Set(), lessons, none)]).toEqual([...KIND_TRACKS]);
  });

  it('offers only open lessons to pick up', () => {
    expect(openLessonNumbers(lessons, none)).toEqual(basics.map((l) => l.n));
    expect(openLessonNumbers(lessons, new Set<KindTrack>(['law']))).toEqual([...basics.map((l) => l.n), 15, 20, 21, 22]);
  });

  it('serves each course home publicly and cached, like the study index', () => {
    for (const k of KIND_TRACKS) {
      expect(gateFor(TRACK_META[k].path)).toBeNull();
      expect(isStaticPublic(TRACK_META[k].path)).toBe(true);
      // And has its own Spanish address (it redirected to the English page until 2026-12-19).
      expect(lhref('es', TRACK_META[k].path)).toBe(`/es${TRACK_META[k].path}`);
    }
  });
});
