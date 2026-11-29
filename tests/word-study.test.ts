import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOOK_CODES } from '@/lib/bible-books';
import { parseStrong, segmentVerse } from '@/lib/word-segments';
import { getLexiconEntry, getOccurrences, getStudyVerse } from '@/lib/word-study';

const DIR = path.join(process.cwd(), 'content/bible');
const json = (rel: string) => JSON.parse(readFileSync(path.join(DIR, rel), 'utf8'));
const english = (book: string, c: number, v: number, phrase: string) =>
  getStudyVerse(book, c, v)!.words.filter((w) => w.english === phrase);

describe('sources and licenses', () => {
  const { sources } = json('sources.json') as { sources: Record<string, unknown>[] };
  it('every source names its license, a license link and the credit we show', () => {
    for (const s of sources) {
      for (const k of ['id', 'name', 'url', 'license', 'licenseUrl', 'attribution', 'usedFor']) expect(s[k], `${s.id}.${k}`).toBeTruthy();
      if (s.fetch !== false) expect(s.sha256, `${s.id}.sha256`).toMatch(/^[0-9a-f]{64}$/);
      expect(String(s.url)).not.toMatch(/blueletterbible/i);
    }
  });
  it('every data file is covered by a source', () => {
    const outputs = sources.flatMap((s) => s.outputs as string[]);
    for (const entry of readdirSync(DIR)) {
      if (['sources.json', 'SOURCES.md'].includes(entry)) continue;
      const covered = outputs.some((o) => o === entry || o === `${entry}/` || o.startsWith(`${entry}/`));
      expect(covered, `content/bible/${entry} has no entry in sources.json`).toBe(true);
    }
  });
  it('CC BY data carries the STEP Bible credit', () => {
    for (const s of sources.filter((x) => String(x.license).includes('CC BY'))) expect(s.attribution).toMatch(/STEP Bible/);
  });
});

describe('word-study data', () => {
  it('has all 66 books, text and words', () => {
    for (const code of BOOK_CODES) {
      expect(existsSync(path.join(DIR, `bsb/${code}.json`)), code).toBe(true);
      expect(existsSync(path.join(DIR, `bsb-words/${code}.json`)), code).toBe(true);
    }
  });
  it('every English span is inside its verse, trimmed, and every Strong\'s number is in the lexicon', () => {
    const lex = { greek: json('lexicon/greek.json'), hebrew: json('lexicon/hebrew.json') };
    let words = 0;
    BOOK_CODES.forEach((code, i) => {
      const text = json(`bsb/${code}.json`);
      const { forms, verses } = json(`bsb-words/${code}.json`);
      const l = i >= 39 ? lex.greek : lex.hebrew;
      for (const c of Object.keys(verses))
        for (const v of Object.keys(verses[c])) {
          const t: string = text[c][v];
          expect(t, `${code} ${c}:${v}`).toMatch(/\S/);
          expect(t, `${code} ${c}:${v}`).not.toMatch(/ [,.;:!?”’)]|[“‘(] |  |vvv|<|\|/);
          for (const [s, e, strong, form] of verses[c][v]) {
            words++;
            if (s >= 0) expect(t.slice(s, e), `${code} ${c}:${v}`).toMatch(/^\S(.*\S)?$/);
            if (strong) expect(l[strong], `${code} ${c}:${v} Strong's ${strong}`).toBeTruthy();
            expect(forms[form], `${code} ${c}:${v}`).toBeTruthy();
          }
        }
    });
    expect(words).toBeGreaterThan(400_000);
  });
});

describe('word-study lookups', () => {
  it('lines English up with the right Greek and Hebrew', () => {
    expect(english('MRK', 1, 1, 'of God')[0]).toMatchObject({ strong: 'G2316', original: 'Θεοῦ', lang: 'greek' });
    expect(english('JHN', 3, 16, 'loved')[0]).toMatchObject({ strong: 'G25' });
    expect(english('GEN', 1, 1, 'In the beginning')[0]).toMatchObject({ strong: 'H7225', translit: 'bə·rê·šîṯ' });
    expect(english('GEN', 1, 1, 'created')[0]).toMatchObject({ strong: 'H1254' });
  });
  it('keeps untranslated words and folded phrases', () => {
    const mk = getStudyVerse('MRK', 1, 1)!;
    expect(mk.words.some((w) => w.start < 0 && w.strong === 'G3588')).toBe(true); // the article, not rendered
    const ahead = english('MRK', 1, 2, 'ahead of You');
    expect(ahead.map((w) => w.strong).sort()).toEqual(['G4253', 'G4383', 'G4771']);
  });
  it('reads lexicon entries, occurrences and notes', () => {
    expect(getLexiconEntry('G26')).toMatchObject({ lemma: 'ἀγάπη', gloss: 'love' });
    expect(getLexiconEntry('H2617')!.gloss).toBe('kindness');
    expect(getLexiconEntry('G0')).toBeNull();
    const love = getOccurrences('G26', { limit: 3 });
    expect(love.total).toBeGreaterThan(100);
    expect(love.refs[0].label).toBe('Matthew 24:12');
    expect(getStudyVerse('MRK', 1, 1)!.notes[0]).toMatch(/SBL and WH/);
  });
  it('segments a verse into plain and tappable runs that rebuild the text', () => {
    const v = getStudyVerse('MRK', 1, 2)!;
    const segs = segmentVerse(v.text, v.words);
    expect(segs.map((s) => s.text).join('')).toBe(v.text);
    expect(segs.find((s) => s.text === 'ahead of You')!.words).toHaveLength(3);
    expect(parseStrong('h0430')).toEqual({ lang: 'hebrew', n: 430 });
    expect(parseStrong('X12')).toBeNull();
  });
  it('every session passage exists in the BSB too', async () => {
    const { getSessions } = await import('@/lib/content');
    const { parseRefs } = await import('@/lib/bible');
    for (const s of getSessions('en'))
      for (const r of parseRefs(s.passage)) expect(getStudyVerse(r.book, r.from[0], r.from[1]), r.label).not.toBeNull();
  });
});
