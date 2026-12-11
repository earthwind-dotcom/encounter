import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ATOMS, AORIST_TIP, describeParsing, parsingAtoms } from '@/lib/parsing-labels';
import { lexiconNotes } from '@/lib/lexicon-notes';
import { NOTE_KIND_HINT, NOTE_KINDS } from '@/lib/lexicon-note-copy';
import { LexiconNotesSchema } from '@/lib/schemas';
import { getBookCounts, getLexiconEntry, getOccurrences, getStudyVerse } from '@/lib/word-study';
import { parseRefs } from '@/lib/bible';
import { BOOK_CODES } from '@/lib/bible-books';
import { familyOf, getFamily } from '@/lib/word-families';
import { LANGS } from '@/lib/i18n';

/** Old Testament depth (F15, F23, F25, F26): plain parsing, lexicon notes, per-book counts, the hesed family. */
const ROOT = path.resolve(__dirname, '..');
const PARSING: string[] = JSON.parse(readFileSync(path.join(ROOT, 'content/bible/parsing.json'), 'utf8'));

describe('plain-language parsing (F23)', () => {
  it('maps every atom in parsing.json, so no raw code can reach a reader', () => {
    const missing = [...new Set(PARSING.flatMap(parsingAtoms))].filter((a) => !ATOMS[a]);
    expect(missing).toEqual([]);
  });
  it('describes every parsing string in all three languages, with no leftover source wording', () => {
    for (const p of PARSING) {
      for (const lang of LANGS) {
        const d = describeParsing(p, lang);
        if (!p.trim()) {
          expect(d).toBeNull();
          continue;
        }
        expect(d!.known, p).toBe(true);
        expect(d!.plain, `${lang} ${p}`).not.toBe('');
        expect(d!.technical, `${lang} ${p}`).not.toBe('');
        // None of the source's shorthand survives: " | ", " - ", bare codes like cdc or md.
        for (const line of [d!.plain, d!.technical]) {
          expect(line, `${lang} ${p}`).not.toMatch(/ \| | - |\bcdc\b|\bmd\b|\bfd\b|\bmdd\b|IntPrtcl|QalPass|Preposition-|undefined/);
        }
      }
    }
  });
  it('reads the classic examples the way the panel promised', () => {
    expect(describeParsing('Verb - Qal - Perfect - third person masculine singular', 'en')!.plain).toBe('he did it (simple action; completed)');
    expect(describeParsing('Noun - masculine singular construct | third person masculine singular', 'en')!.plain).toMatch(/^a noun, one, joined to the next word .* \+ his$/);
    expect(describeParsing('Conjunctive waw | Verb - Qal - Consecutive imperfect - third person feminine singular', 'es')!.plain).toBe('y + ella lo hizo (acción simple; contada como lo que pasó después)');
    expect(describeParsing('Noun - cdc', 'en')!.technical).toBe('noun, common, dual, construct');
    expect(describeParsing('Verb - Hifil - Imperative - masculine plural', 'pt')!.plain).toMatch(/^façam isso!/);
    expect(describeParsing('Noun - masculine singular determinate', 'en', { aramaic: true })!.technical).toContain('emphatic state');
  });
  it('flags a Greek aorist for the one-line caution, and only then', () => {
    expect(describeParsing('Verb - Aorist Indicative Active - 3rd Person Singular', 'en')!.aorist).toBe(true);
    expect(describeParsing('Verb - Present Indicative Active - 3rd Person Singular', 'en')!.aorist).toBe(false);
    for (const lang of LANGS) expect(AORIST_TIP[lang].split(/(?<=\.) /).length).toBeLessThanOrEqual(2);
  });
  it('says so plainly when the source uses a code it never explains, rather than guessing', () => {
    const d = describeParsing('Article | Noun - proper - mb', 'en')!;
    expect(d.technical).toContain('a code the source doesn’t explain (“mb”)');
    expect(d.plain).toBe('the + a name');
  });
});

describe('lexicon notes (F25)', () => {
  const raw = JSON.parse(readFileSync(path.join(ROOT, 'content/lexicon-notes.json'), 'utf8'));
  const notes = LexiconNotesSchema.parse(raw);
  it('has about ten, each labelled, tied to a real verse that uses the word, in three languages', () => {
    expect(notes.length).toBeGreaterThanOrEqual(10);
    for (const n of notes) {
      for (const s of n.strong) expect(getLexiconEntry(s), s).not.toBeNull();
      const [ref] = parseRefs(n.verse);
      expect(ref, n.verse).toBeTruthy();
      const words = getStudyVerse(ref.book, ref.from[0], ref.from[1])!.words.map((w) => w.strong);
      expect(n.strong.some((s) => words.includes(s)), `${n.verse} uses ${n.strong}`).toBe(true);
      for (const l of LANGS) {
        expect(n.text[l].length, `${n.strong} ${l}`).toBeLessThan(420);
        expect(n.text[l], `${n.strong} ${l}`).not.toMatch(/—/);
      }
      expect(NOTE_KINDS[n.kind]).toBeTruthy();
      expect(NOTE_KIND_HINT[n.kind]).toBeTruthy();
    }
  });
  it('covers the words the panel named first: YHWH, hesed, hamartia, ekklesia, agape and phileo, dynamis, logos', () => {
    const m = lexiconNotes();
    for (const s of ['H3068', 'H2617', 'G266', 'G1577', 'G25', 'G26', 'G5368', 'G1411', 'G3056']) expect(m.has(s), s).toBe(true);
    expect(m.get('H3068')!.text.en).toMatch(/Jehovah/);
  });
  it('gives each word one note', () => {
    const all = notes.flatMap((n) => n.strong);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('verses per book (F26)', () => {
  it('adds up to the word’s verse count, in Bible order, with no empty books', () => {
    for (const s of ['H2617', 'G4697', 'G1343', 'H3068']) {
      const rows = getBookCounts(s);
      expect(rows.reduce((t, [, n]) => t + n, 0), s).toBe(getOccurrences(s).total);
      const ix = rows.map(([b]) => BOOK_CODES.indexOf(b as (typeof BOOK_CODES)[number]));
      expect(ix, s).toEqual([...ix].sort((a, b) => a - b));
      for (const [, n] of rows) expect(n).toBeGreaterThan(0);
    }
  });
  it('shows hesed leaning on the Psalms, Psalm 136 included', () => {
    const rows = Object.fromEntries(getBookCounts('H2617'));
    expect(rows.PSA).toBeGreaterThan(100);
    expect(Math.max(...Object.values(rows))).toBe(rows.PSA);
    expect(getBookCounts('nonsense')).toEqual([]);
  });
});

describe('the hesed word family (F15)', () => {
  it('exists in three languages and claims hesed, its verb, chasid and the Greek mercy word', () => {
    for (const lang of LANGS) {
      const f = getFamily('hesed', lang)!;
      expect(f.translated, lang).toBe(true);
    }
    for (const s of ['H2617', 'H2616', 'H2623', 'G1656']) expect(familyOf(s), s).toBe('hesed');
  });
  it('counts what the data says, and sets the "shame" homonym aside honestly', () => {
    const f = getFamily('hesed', 'en')!;
    expect(getLexiconEntry('H2617')!.verses).toBe(241);
    expect(f.body).toMatch(/241/);
    for (const r of ['Leviticus 20:17', 'Proverbs 14:34']) expect(f.body).toContain(r);
    expect(f.short).toMatch(/26 times/);
    expect(getOccurrences('H2617', { limit: 1000 }).refs.filter((o) => o.book === 'PSA' && o.chapter === 136)).toHaveLength(26);
  });
});
