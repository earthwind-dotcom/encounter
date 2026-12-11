import { describe, expect, it } from 'vitest';
import { isBibleRoute, isLearnRoute, isReaderRoute, isYouRoute } from '@/lib/shell-routes';

describe('app shell routes', () => {
  it('treats only the lesson pages as reader routes (the tab bar steps aside there)', () => {
    for (const p of ['/course/1', '/course/13', '/study/3', '/study/19/']) expect(isReaderRoute(p)).toBe(true);
    for (const p of ['/course', '/study', '/study/words', '/study/notebook', '/study/families/compassion', '/course/pathway/offer', '/practices/lament', '/course/complete', '/study/complete', '/'])
      expect(isReaderRoute(p)).toBe(false);
  });

  it('lights Learn for the courses and practices, Bible for the reader and word families', () => {
    for (const p of ['/course', '/course/4', '/study', '/study/7', '/practices', '/practices/lament', '/course/complete', '/study/complete', '/follow', '/follow/rhythm', '/follow/threshold']) expect(isLearnRoute(p)).toBe(true);
    for (const p of ['/study/words', '/study/notebook', '/study/families', '/questions', '/library', '/']) expect(isLearnRoute(p)).toBe(false);
    for (const p of ['/study/words', '/study/families', '/study/families/righteous']) expect(isBibleRoute(p)).toBe(true);
    for (const p of ['/study', '/study/8', '/study/wordsmith', '/questions']) expect(isBibleRoute(p)).toBe(false);
  });

  it('lights You for the member pages and the doors in', () => {
    for (const p of ['/account', '/study/notebook', '/facilitate/group-kit', '/signin', '/signup', '/talk']) expect(isYouRoute(p)).toBe(true);
    for (const p of ['/', '/talking', '/study', '/questions']) expect(isYouRoute(p)).toBe(false);
  });
});
