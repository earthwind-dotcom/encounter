import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getLibrary, libraryText } from '@/lib/content';

/**
 * F242: content/library.json became one file per article, content/library/<section>/<slug>.html,
 * with the section notes and order in content/library/sections.json. The PR that split it proved
 * the new loader's output equal to the JSON's (every field, every article's processed HTML, and
 * the search text except one stale character, below) before deleting the JSON. These checks keep
 * the shape it had: the same sections and articles in the same order, so URLs and search stay put.
 */
const ROOT = path.resolve(__dirname, '..');
const lib = getLibrary();

/** Every article's slug, by section, in the order library.json had them. */
const ORDER: Record<string, string[]> = {
  reflections: ['meek', 'dust', 'psalm88', 'whose-world', 'frame', 'verse-bent', 'moabite', 'two-drafts', 'rule-breaks', 'third-way', 'life-age', 'luke-checked', 'couldnt-lose', 'dead-rise', 'church-shape'],
  roots: ['about', 'raqia', 'aionios', 'praus', 'nephesh', 'sheol'],
  provenance: ['about', 'gospels', 'adultery', 'paul', 'chronicles', 'genesis', 'ham', 'rapture', 'ruth', 'wisdom', 'cheek'],
  wonder: ['about', 'ages', 'sample'],
  encounter: ['overview', 'shape', 'stage0', 'stage1', 'stage2', 'stage3', 'offer'],
  colophon: ['what', 'method', 'status', 'coming'],
};

describe('the Library, one file per article', () => {
  it('keeps the six sections and 46 articles, in the old order', () => {
    expect(Object.keys(lib)).toEqual(Object.keys(ORDER));
    for (const [k, slugs] of Object.entries(ORDER)) expect(lib[k].articles.map((a) => a.slug), k).toEqual(slugs);
    expect(Object.values(lib).reduce((n, s) => n + s.articles.length, 0)).toBe(46);
  });
  it('no longer has the old blob', () => expect(existsSync(path.join(ROOT, 'content/library.json'))).toBe(false));
  it('keeps ids, titles in every language, and a note per Library section', () => {
    expect(lib.roots.articles.find((a) => a.slug === 'raqia')).toMatchObject({ id: 'roots-raqia', n: '01', ref: 'Genesis 1:6', langs: ['en', 'es', 'pt'], title: { en: 'Firmament', es: 'Firmamento', pt: 'Firmamento' } });
    for (const k of ['reflections', 'roots', 'provenance', 'wonder']) expect(lib[k].note.en, k).toBeTruthy();
  });
  it('derives the English search text from the HTML, leaving the other languages out', () => {
    const html = '<div class="l-en"><p>The &ldquo;word&rdquo; &amp; its &eacute;cho</p></div><div class="l-es"><p>La palabra</p></div><p class="xlate">x</p>';
    expect(libraryText(html)).toBe('The “word” & its écho');
    // The old JSON stored the praus text from before its Greek was fixed (πρα∡ς); the derived text has it right.
    expect(lib.roots.articles.find((a) => a.slug === 'praus')!.text).toContain('πραΰς');
    expect(lib.roots.articles.find((a) => a.slug === 'raqia')!.text).toMatch(/expanse/);
  });
});
