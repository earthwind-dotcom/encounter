import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { familyOf, familyWords, getFamilies, markedVerse } from '@/lib/word-families';
import { gateFor } from '@/lib/access';
import { getLessons } from '@/lib/study';

const DIR = path.join(process.cwd(), 'content/words');
const families = getFamilies('en');
const LABEL = /\*\[(consensus|strong majority|debated|our read|rejected)(:[^\]\n]*)?\]\*/g;

describe('word families', () => {
  it('has at least three, each with words, verses, sources and the five parts', () => {
    expect(families.length).toBeGreaterThanOrEqual(3);
    for (const f of families) {
      expect(f.words.length, f.slug).toBeGreaterThan(0);
      expect(f.verses.length, f.slug).toBeGreaterThan(0);
      expect(f.sources.length, f.slug).toBeGreaterThan(0);
      for (const h of ['## The family', '## Where it shows up', '## Watch out for', '## Where this leaves you']) expect(f.body, `${f.slug} ${h}`).toContain(h);
    }
  });
  it('names only words the dictionary knows', () => {
    for (const f of families) expect(familyWords(f).length, f.slug).toBe(f.words.length);
  });
  it('marks the family word in every key verse', () => {
    for (const f of families) {
      for (const v of f.verses) {
        const m = markedVerse(v);
        expect(m, `${f.slug} ${v.ref}`).not.toBeNull();
        expect(m!.marks.length, `${f.slug} ${v.ref} ${v.strong}`).toBeGreaterThan(0);
        expect(f.words.map((w) => w.strong), `${f.slug} ${v.strong}`).toContain(v.strong);
      }
    }
  });
  it('uses no em dashes and only the five labels, each on one line', () => {
    for (const file of readdirSync(DIR)) {
      const text = readFileSync(path.join(DIR, file), 'utf8');
      expect(text, file).not.toMatch(/—/);
      const all = text.match(/\*\[[^\]]*\]\*/g) ?? [];
      expect(all.length, file).toBe((text.match(LABEL) ?? []).length);
    }
  });
  it('dates every book it cites', () => {
    for (const f of families) for (const s of f.sources.filter((x) => x.includes('*'))) expect(s, f.slug).toMatch(/\b(1[89]|20)\d\d\)/);
  });
  it('links only to pages that exist', () => {
    const routes = new Set(['/talk', '/study/words', '/study', ...getLessons('en').map((l) => `/study/${l.n}`)]);
    for (const f of families) for (const m of f.body.matchAll(/\]\((\/[^)\s#?]*)/g)) expect(routes.has(m[1]), `${f.slug} -> ${m[1]}`).toBe(true);
  });
  it('is open to anyone', () => {
    expect(gateFor('/study/families')).toBeNull();
    for (const f of families) expect(gateFor(`/study/families/${f.slug}`)).toBeNull();
  });
});

describe('word families: tap-a-word link', () => {
  it('finds the family a word belongs to, and nothing for a word outside every family', () => {
    expect(familyOf('G4697')).toBe('compassion');
    expect(familyOf('G2316')).toBeNull();
  });
});
