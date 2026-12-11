import { describe, expect, it } from 'vitest';
import { fill, fromSearch, isFiltering, keeps, NO_FILTER, toSearch, visible, type FilterItem } from '@/lib/index-filter';
import { sessionFor } from '@/lib/indexes';
import { getPractices, goesBadly } from '@/lib/practices';

/** Layout L5: the index pages' filter row and what the cards show. */
const items: FilterItem[] = [
  { href: '/questions/did-jesus-exist', group: 'history', mine: true },
  { href: '/questions/trinity', group: 'history', mine: true },
  { href: '/questions/hell', group: 'god-and-evil', mine: false },
  { href: '/questions/doubt', group: 'belief', mine: false },
];

describe('index filter', () => {
  it('shows everything with no filter on', () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
    expect(visible(items, NO_FILTER)).toHaveLength(4);
  });
  it('filters by theme', () => {
    expect(visible(items, { ...NO_FILTER, group: 'history' })).toEqual(['/questions/did-jesus-exist', '/questions/trinity']);
  });
  it('keeps only the session\'s items with "for my session"', () => {
    expect(visible(items, { ...NO_FILTER, mine: true })).toEqual(['/questions/did-jesus-exist', '/questions/trinity']);
  });
  it('keeps only search hits, in page order, and every filter must agree', () => {
    const hits = new Set(['/questions/hell', '/questions/trinity']);
    expect(visible(items, { ...NO_FILTER, hits })).toEqual(['/questions/trinity', '/questions/hell']);
    expect(visible(items, { group: 'history', mine: false, hits })).toEqual(['/questions/trinity']);
    expect(visible(items, { group: 'belief', mine: true, hits })).toEqual([]);
    expect(keeps(items[3], { ...NO_FILTER, hits: new Set() })).toBe(false);
  });
  it('round-trips through the address and ignores unknown themes', () => {
    expect(fromSearch('?theme=history&mine=1&q=paul', ['history'])).toEqual({ group: 'history', mine: true, q: 'paul' });
    expect(fromSearch('?theme=nope', ['history']).group).toBeNull();
    expect(toSearch('?x=1&theme=old', { group: 'belief', mine: false, q: ' doubt ' })).toBe('?x=1&theme=belief&q=doubt');
    expect(toSearch('?theme=old&mine=1', { group: null, mine: false, q: '' })).toBe('');
  });
  it('fills templates', () => {
    expect(fill('Showing {n} of {total}', { n: 3, total: 25 })).toBe('Showing 3 of 25');
    expect(fill('Nothing matches “{q}”.', { q: 'x' })).toBe('Nothing matches “x”.');
  });
});

describe('"for my session"', () => {
  const sessions = [1, 2, 3, 4];
  it('follows the Continue card when it points into the course', () => {
    expect(sessionFor({ mode: 'next', itemKey: 'course:3', track: 'course', n: 3, href: '/course/3' }, new Set(['course:1', 'course:2']), sessions)).toBe(3);
  });
  it('falls back to the first unfinished session (a new member starts at 1)', () => {
    expect(sessionFor({ mode: 'start' }, new Set(), sessions)).toBe(1);
    expect(sessionFor({ mode: 'next', itemKey: 'study:2', track: 'study', n: 2, href: '/study/2' }, new Set(['course:1']), sessions)).toBe(2);
  });
  it('is null once every session is done', () => {
    expect(sessionFor({ mode: 'finished' }, new Set(sessions.map((n) => `course:${n}`)), sessions)).toBeNull();
  });
});

describe('practice cards: "If it goes badly"', () => {
  it('every practice has one, in English, Spanish and Portuguese', () => {
    for (const lang of ['en', 'es', 'pt'] as const) {
      for (const p of getPractices(lang)) {
        const text = goesBadly(p);
        expect(text.length, `${p.slug} (${lang})`).toBeGreaterThan(20);
        expect(text, `${p.slug} (${lang})`).not.toMatch(/[*#]|\]\(/);
      }
    }
  });
  it('quotes the section\'s opening, clipped at a word', () => {
    const lament = getPractices('en').find((p) => p.slug === 'lament')!;
    expect(goesBadly(lament)).toMatch(/^You might sit down and feel nothing/);
    expect(goesBadly(lament, 30).endsWith('…')).toBe(true);
  });
});
