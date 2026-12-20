import { describe, expect, it } from 'vitest';
import { citedIn } from '@/components/path/syllabus';
import { bibEntry } from '@/lib/bibliography';
import { LANGS } from '@/lib/i18n';
import { getLessons } from '@/lib/study';
import { KIND_TRACKS } from '@/lib/study-tracks';
import { PAPER_CRITERIA, SYLLABUS } from '@/lib/syllabus';

/** The six courses' syllabuses (src/lib/syllabus.ts): complete in every language, and no book a lesson doesn't cite. */
const texts = (o: unknown): Record<string, string>[] =>
  !o || typeof o !== 'object' ? [] : 'en' in o ? [o as Record<string, string>] : Object.values(o).flatMap(texts);

describe('the course syllabuses', () => {
  it.each(KIND_TRACKS)('%s: every book is registered and cited by a lesson of that course', (k) => {
    const lessons = getLessons('en').filter((l) => l.track === k);
    const books = [SYLLABUS[k].mainBook, ...SYLLABUS[k].alsoBooks];
    expect(new Set(books).size).toBe(books.length);
    for (const b of books) {
      expect(bibEntry(b), b).toBeDefined();
      expect(citedIn(b, lessons), `${k}: no lesson cites ${b}`).not.toEqual([]);
    }
  });

  it('is written in every language, with no em dashes', () => {
    const all = texts([SYLLABUS, PAPER_CRITERIA].map((x) => Object.values(x)));
    expect(all.length).toBeGreaterThanOrEqual(6 * 5 + 5 * 3);
    for (const t of all) for (const lang of LANGS) {
      expect(t[lang], t.en).toBeTruthy();
      expect(t[lang]).not.toMatch(/—/);
    }
  });

  it('names the lessons that cite a book, by their number in the course', () => {
    const law = getLessons('en').filter((l) => l.track === 'law');
    expect(citedIn('wright-2004-ot-ethics', law)).toEqual([1, 3]);
    expect(() => citedIn('nobody-1999-nothing', law)).toThrow(/Unknown/);
  });
});
