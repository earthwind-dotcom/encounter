import { describe, expect, it } from 'vitest';
import { fold, isSearchScope, search } from '@/lib/search';

describe('search', () => {
  it('ignores case and accents', () => {
    expect(fold('Jesús ÉL')).toBe('jesus el');
  });
  it('finds a hard question by its subject and ranks it first', () => {
    const hits = search('resurrection', 'en');
    expect(hits[0].href).toBe('/questions/resurrection');
  });
  it('finds Spanish content without accents typed', () => {
    expect(search('resurreccion', 'es').some((h) => h.href === '/questions/resurrection')).toBe(true);
  });
  it('requires every term to match', () => {
    expect(search('tacitus xyzzyqq', 'en')).toHaveLength(0);
    expect(search('tacitus pilate', 'en').length).toBeGreaterThan(0);
  });
  it('reaches the imported library', () => {
    expect(search('praus', 'en').some((h) => h.href === '/library/roots/praus')).toBe(true);
  });
  it('shows confidence labels by their real names, never the raw tokens', () => {
    const hits = search('grace', 'en', 200);
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(h.snippet, h.href).not.toMatch(/\bmy read\b|one major view/i);
    expect(search('consensus', 'en', 200).some((h) => h.href === '/course/1' && /\(Consensus\)/.test(h.snippet))).toBe(true);
  });
  it('points pathway pages at their new home, and the invitation at its public address', () => {
    const hrefs = search('threshold', 'en', 200).map((h) => h.href);
    expect(hrefs.some((h) => h.startsWith('/course/pathway/') && h !== '/course/pathway/offer')).toBe(false);
  });
  it('finds the study tools by what people type for them', () => {
    expect(search('greek', 'en')[0].href).toBe('/study/words');
    expect(search('hebrew', 'en')[0].href).toBe('/study/words');
    expect(search("strong's", 'en')[0].href).toBe('/study/words');
    expect(search('strongs', 'en')[0].href).toBe('/study/words');
    expect(search('word study', 'en')[0].href).toBe('/study/words');
    expect(search('notebook', 'en')[0].href).toBe('/study/notebook');
    expect(search('cuaderno', 'es')[0].href).toBe('/study/notebook');
    expect(search('griego', 'es')[0].href).toBe('/study/words');
  });
  it('searches within one index when given a scope (the index pages\' search-within)', () => {
    const all = search('resurrection', 'en', 200);
    expect(all.some((h) => !h.href.startsWith('/questions/'))).toBe(true);
    const scoped = search('resurrection', 'en', 200, '/questions/');
    expect(scoped.length).toBeGreaterThan(0);
    expect(scoped.every((h) => h.href.startsWith('/questions/'))).toBe(true);
    expect(search('praus', 'en', 200, '/library/').map((h) => h.href)).toContain('/library/roots/praus');
    expect(search('lament', 'en', 200, '/practices/').map((h) => h.href)).toContain('/practices/lament');
    expect(search('lamento', 'es', 200, '/practices/').map((h) => h.href)).toContain('/practices/lament');
  });
  it('only accepts the three index scopes', () => {
    expect(isSearchScope('/questions/')).toBe(true);
    expect(isSearchScope('/account/')).toBe(false);
    expect(isSearchScope(null)).toBe(false);
  });
});
