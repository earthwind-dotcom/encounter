import { describe, expect, it } from 'vitest';
import { completionAction, progressSaved } from '@/lib/completion';
import { evidenceCounts } from '@/lib/evidence';
import { wordStudyHref } from '@/lib/word-links';
import { diagnosePassage } from '@/lib/bible';
import { problemText } from '@/lib/passage-problem';
import { isSameOrigin } from '@/lib/same-origin';
import { indentLines } from '@/lib/outline';
import { getLibrary } from '@/lib/content';

describe('lesson completion: one action', () => {
  it('completes and continues, then offers the next lesson, then finishes', () => {
    expect(completionAction(false, true)).toBe('complete-continue');
    expect(completionAction(true, true)).toBe('next');
    expect(completionAction(false, false)).toBe('complete');
    expect(completionAction(true, false)).toBe('finish');
  });
  it('only counts a save that answered with the state asked for', () => {
    expect(progressSaved(true, true)).toBe(true);
    // toggleProgress answers false when the session has expired: never move on then.
    expect(progressSaved(true, false)).toBe(false);
    expect(progressSaved(true, undefined)).toBe(false);
    expect(progressSaved(false, false)).toBe(true);
  });
});

describe('evidence bar', () => {
  it('counts each of the five labels in their fixed order and maps "my read"', () => {
    expect(evidenceCounts(['debated: two views', 'consensus', 'my read', 'consensus', 'nonsense'])).toEqual([
      { key: 'consensus', n: 2 },
      { key: 'debated', n: 1 },
      { key: 'our read', n: 1 },
    ]);
    expect(evidenceCounts([])).toEqual([]);
  });
});

describe('"Look up the words" links', () => {
  it('links a passage reference and skips anything that isn’t one', () => {
    expect(wordStudyHref('Psalm 88')).toBe('/study/words?ref=Psalm%2088');
    expect(wordStudyHref('2 Samuel 24 · 1 Chronicles 21')).toBe('/study/words?ref=2%20Samuel%2024');
    expect(wordStudyHref('Genesis 1:6–8')).toBe(`/study/words?ref=${encodeURIComponent('Genesis 1:6–8')}`);
    expect(wordStudyHref('method')).toBeNull();
    expect(wordStudyHref(undefined)).toBeNull();
  });
  it('gives every Roots and Reflections passage article a link that opens', () => {
    const lib = getLibrary();
    for (const a of [...lib.roots.articles, ...lib.reflections.articles]) {
      const href = wordStudyHref(a.ref);
      if (a.ref === 'method') continue;
      expect(href, a.slug).not.toBeNull();
      const ref = decodeURIComponent(href!.split('ref=')[1]);
      expect(diagnosePassage(ref), `${a.slug}: ${ref}`).toBeNull();
    }
  });
});

describe('word study: specific passage errors', () => {
  it('names an unknown book and suggests the closest', () => {
    expect(diagnosePassage('Habakuk 1:1')).toEqual({ kind: 'book', asked: 'Habakuk', suggestion: 'Habakkuk' });
    expect(diagnosePassage('Hezekiah 99')).toMatchObject({ kind: 'book', asked: 'Hezekiah' });
  });
  it('says how many chapters or verses there are', () => {
    expect(diagnosePassage('Psalm 999')).toEqual({ kind: 'chapter', book: 'Psalm', chapters: 150 });
    expect(diagnosePassage('John 3:99')).toEqual({ kind: 'verse', book: 'John', chapter: 3, verses: 36 });
    expect(diagnosePassage('1 John 2:1')).toBeNull();
    expect(diagnosePassage('1john 2:1')).toBeNull();
    expect(diagnosePassage('???')).toEqual({ kind: 'format' });
  });
  it('words it in all three languages', () => {
    const p = diagnosePassage('Psalm 999');
    expect(problemText(p, 'en')).toBe('Psalm has 150 chapters. Try a chapter from 1 to 150.');
    expect(problemText(p, 'es')).toContain('150 capítulos');
    expect(problemText(p, 'pt')).toContain('150 capítulos');
    expect(problemText({ kind: 'format' }, 'en')).toContain('Psalm 23');
    expect(problemText({ kind: 'format' }, 'es')).toContain('Salmo 23');
    expect(problemText({ kind: 'format' }, 'pt')).toContain('Salmos 23');
    expect(problemText(diagnosePassage('Habakuk 1:1'), 'pt')).toContain('Habakkuk');
    // The suggestion and book name come in the reader's language, and no message says book names are English.
    expect(problemText(diagnosePassage('Habakuk 1:1', 'pt'), 'pt')).toContain('Habacuque');
    expect(problemText(diagnosePassage('Salmo 999', 'es'), 'es')).toContain('Salmo tiene 150 capítulos');
    expect(problemText(diagnosePassage('Xyzzy 1:1', 'es'), 'es')).not.toMatch(/inglés/);
  });
});

describe('keepalive notebook saves', () => {
  it('accepts only same-origin requests', () => {
    expect(isSameOrigin('https://encounter.understaffed.tech', 'encounter.understaffed.tech')).toBe(true);
    expect(isSameOrigin('http://localhost:3423', 'localhost:3423')).toBe(true);
    expect(isSameOrigin('https://evil.example', 'encounter.understaffed.tech')).toBe(false);
    expect(isSameOrigin(null, 'encounter.understaffed.tech')).toBe(false);
    expect(isSameOrigin('not a url', 'x')).toBe(false);
    expect(isSameOrigin('https://encounter.understaffed.tech', 'internal:8080', 'encounter.understaffed.tech')).toBe(true);
  });
});

describe('outline indent buttons', () => {
  it('indents and outdents every selected line by two spaces', () => {
    const v = 'I. Intro\nA. One\nB. Two';
    const r = indentLines(v, 9, 20, false);
    expect(r.value).toBe('I. Intro\n  A. One\n  B. Two');
    const back = indentLines(r.value, r.start, r.end, true);
    expect(back.value).toBe(v);
    expect(indentLines('x', 0, 0, false)).toEqual({ value: '  x', start: 2, end: 2 });
    expect(indentLines('x', 0, 0, true).value).toBe('x');
  });
});
