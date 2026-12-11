import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatGloss, origAttrs } from '@/lib/word-segments';
import { buildEntry, type LexRow } from '@/lib/lexicon-senses';
import { getLexiconEntry, getReaderVerses, getStudyVerse } from '@/lib/word-study';
import { readerLabels } from '@/app/[lang]/study/word-reader-data';
import { F } from '@/app/[lang]/study/families/copy';

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');
const meaning = (strong: string) => {
  const e = getLexiconEntry(strong)!;
  return formatGloss(e.gloss, e.senses);
};

describe('word senses: golden outputs (F19)', () => {
  it('chesed is kindness; "shame" is a separate word, never a meaning', () => {
    const e = getLexiconEntry('H2617')!;
    expect(meaning('H2617')).toBe('kindness');
    expect(e.senses ?? []).not.toContain('shame');
    expect(e.homonyms).toEqual([{ gloss: 'shame' }]);
  });
  it('dabar folds its senses and drops "Chronicles"', () => {
    expect(meaning('H1697')).toBe('word (speaking, thing, promised, deed, case, because, portion)');
  });
  it('ayin folds its senses, drops the gate name, and keeps "spring" as a homonym', () => {
    expect(meaning('H5869')).toBe('eye (seeing, appearance, before (the eyes), sin)');
    expect(getLexiconEntry('H5869')!.homonyms).toEqual([{ gloss: 'spring' }]);
  });
  it('lev is heart, without the place name Leb', () => {
    expect(meaning('H3820')).toBe('heart');
    expect(getLexiconEntry('H3820')!.homonyms).toBeUndefined();
  });
  it('ben folds its senses and drops the name Beno', () => {
    expect(meaning('H1121')).toBe('son (child, descendant/people, young animal, type of, warrior, aged)');
  });
  it('a common word leads over a rare homonym the BSB hardly uses', () => {
    expect(getLexiconEntry('H5892')!.gloss).toBe('city');
    expect(getLexiconEntry('H5483')!.gloss).toBe('horse');
  });
  it('keeps LORD and God, which are names by nature', () => {
    expect(getLexiconEntry('H3068')!.gloss).toBe('LORD');
    expect(getLexiconEntry('H430')!.gloss).toBe('God');
  });
  it('no entry offers a capitalised name as a sense of a common word', () => {
    const lex = JSON.parse(read('content/bible/lexicon/hebrew.json')) as Record<string, { gloss: string; senses?: string[] }>;
    for (const [n, e] of Object.entries(lex)) {
      if (/^\P{L}*\p{Lu}/u.test(e.gloss)) continue;
      for (const s of e.senses ?? []) expect(s, `H${n}`).not.toMatch(/^\P{L}*\p{Lu}/u);
    }
  });

  it('Psalm 136:1 never says "shame"', () => {
    const v = getReaderVerses({ book: 'PSA', from: [136, 1], to: [136, 1] })[0];
    const chesed = v.words.find((w) => w.strong === 'H2617')!;
    expect(chesed).toBeTruthy();
    expect(JSON.stringify(v)).not.toMatch(/shame/i);
    expect(meaning(chesed.strong!)).not.toMatch(/shame/i);
  });
});

describe('buildEntry', () => {
  const row = (r: Partial<LexRow>): LexRow => ({ hom: '', relation: '', lemma: 'x', translit: 'x', morph: 'H:N-M', gloss: '', def: '', ...r });
  it('drops "a Name of" and "a Part of" rows and proper-name morphs', () => {
    const e = buildEntry([row({ gloss: 'water' }), row({ relation: 'a Name of H1', gloss: 'water place' }), row({ relation: 'a Part of H2', gloss: 'waters' }), row({ morph: 'N:N-M-P', gloss: 'aqua' })]);
    expect(e).toMatchObject({ gloss: 'water' });
    expect(e.senses).toBeUndefined();
  });
  it('keeps a homonym apart only when it is spelled with the same letters', () => {
    const same = buildEntry([row({ hom: 'a', lemma: 'חֶ֫סֶד', gloss: 'kindness' }), row({ hom: 'b', lemma: 'חֶ֫סֶד', gloss: 'shame' })]);
    expect(same.homonyms).toEqual([{ gloss: 'shame' }]);
    const variant = buildEntry([row({ hom: 'a', lemma: 'אַתָּה', gloss: 'you (m.s.)' }), row({ hom: 'b', lemma: 'אַתֶּם', gloss: 'you (m.p.)' })]);
    expect(variant.senses).toEqual(['you (m.p.)']);
    expect(variant.homonyms).toBeUndefined();
  });
});

describe('Strong\'s headwords and verb links (F21)', () => {
  it('shows G1492 as οἶδα, keeps the Strong\'s form, and links no other verb', () => {
    const e = getLexiconEntry('G1492')!;
    expect(e).toMatchObject({ lemma: 'οἶδα', indexLemma: 'εἴδω', strong: 'G1492' });
    expect(e.formOf).toBeUndefined();
    expect(e.forms).toBeUndefined();
  });
  it('the BSB tags only οἶδα forms under G1492 (εἶδον, "I saw", sits under ὁράω, G3708)', () => {
    const parsing = JSON.parse(read('content/bible/parsing.json')) as string[];
    const { forms, verses } = JSON.parse(read('content/bible/bsb-words/MAT.json'));
    const tenses = new Set<string>();
    for (const c of Object.values(verses) as Record<string, number[][]>[])
      for (const ws of Object.values(c)) for (const w of ws) if (w[2] === 1492) tenses.add(parsing[forms[w[3]][2]].split(' - ')[1]?.split(' ')[0]);
    expect([...tenses].filter((t) => t !== 'Perfect' && t !== 'Pluperfect')).toEqual([]);
  });
  it('εἶπον and ἐρῶ link to λέγω, with a combined count; each Strong\'s list stays its own', () => {
    const eipon = getLexiconEntry('G2036')!;
    const lego = getLexiconEntry('G3004')!;
    expect(eipon.formOf).toMatchObject({ strong: 'G3004', lemma: 'λέγω', tense: 'aorist' });
    expect(getLexiconEntry('G2046')!.formOf).toMatchObject({ strong: 'G3004', tense: 'future' });
    expect(lego.forms?.map((f) => f.strong)).toEqual(['G2036', 'G2046']);
    expect(lego.combined).toBe(eipon.combined);
    expect(lego.combined!).toBeGreaterThan(lego.verses);
    expect(lego.combined!).toBeLessThanOrEqual(lego.verses + eipon.verses + getLexiconEntry('G2046')!.verses);
  });
});

describe('BSB translation notes (F20)', () => {
  it('reach the reader for Mark 1:41, and the key explains every siglum they use', () => {
    const v = getReaderVerses({ book: 'MRK', from: [1, 41], to: [1, 41] })[0];
    expect(v.notes).toEqual(['SBL *Moved with indignation*']);
    expect(getReaderVerses({ book: 'MRK', from: [1, 42], to: [1, 42] })[0].notes).toBeUndefined();
    const notes = JSON.parse(read('content/bible/bsb-notes.json')) as Record<string, string[]>;
    const used = new Set(Object.values(notes).flat().flatMap((n) => n.match(/\b(MT|LXX|DSS|SP|SBL|NA|NE|WH|ECM|BYZ|TR|PT|HF)\b/g) ?? []));
    for (const lang of ['en', 'es', 'pt'] as const) {
      const l = readerLabels(lang, { title: '', readAll: '', fold: '' });
      expect(l.noteTitle).toBeTruthy();
      for (const a of used) expect(l.abbr[a], `${lang} ${a}`).toBeTruthy();
    }
  });
  it('the compassion family flags Mark 1:41 as debated in all three languages', () => {
    for (const f of ['compassion.md', 'compassion.es.md', 'compassion.pt.md']) {
      const s = read(`content/words/${f}`);
      expect(s, f).toMatch(/1:41[^]*?\*\[debated\]\*/);
      expect(s, f).toMatch(/SBL/);
      expect(s, f).not.toMatch(/literal/i);
    }
  });
});

describe('Aramaic (F22)', () => {
  it('flags Aramaic words and only those', () => {
    expect(getStudyVerse('DAN', 7, 13)!.words.every((w) => w.aramaic)).toBe(true);
    expect(getStudyVerse('EZR', 4, 8)!.words.some((w) => w.aramaic)).toBe(true);
    expect(getStudyVerse('DAN', 1, 1)!.words.some((w) => w.aramaic)).toBe(false);
    expect(getStudyVerse('GEN', 1, 1)!.words.some((w) => w.aramaic)).toBe(false);
    expect(getReaderVerses({ book: 'DAN', from: [7, 13], to: [7, 13] })[0].words[0].aramaic).toBe(true);
  });
  it('Lesson 8 says Daniel 7 is Aramaic', () => {
    expect(read('content/study/lesson-08.md')).toMatch(/Daniel 7 is written in Aramaic/);
  });
});

describe('original-language text: language tags, direction and fonts (F28 F97 F139)', () => {
  it('Hebrew is he + rtl, Greek is grc', () => {
    expect(origAttrs('hebrew')).toEqual({ lang: 'he', dir: 'rtl' });
    expect(origAttrs(true)).toEqual({ lang: 'he', dir: 'rtl' });
    expect(origAttrs('greek')).toEqual({ lang: 'grc', dir: 'ltr' });
  });
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []; });
  it('no component tags Greek as Modern Greek or hand-rolls a Hebrew lang without rtl', () => {
    for (const f of files(path.join(ROOT, 'src'))) {
      const s = readFileSync(f, 'utf8');
      expect(s, f).not.toMatch(/lang=["{][^>}]*\bel\b['"]/);
      expect(s, f).not.toMatch(/lang=\{[^}]*'he'/);
    }
  });
  it('the imported library tags its word cards', () => {
    const dir = path.join(ROOT, 'content/library');
    const lib = readdirSync(dir)
      .filter((d) => statSync(path.join(dir, d)).isDirectory())
      .flatMap((d) => readdirSync(path.join(dir, d)).map((f) => read(`content/library/${d}/${f}`)))
      .join('\n');
    expect(lib).toContain('class="orig"');
    expect(lib).not.toMatch(/<p class="orig">/);
    expect(lib).not.toContain('&#8737;');
  });
  it('self-hosts the fonts with their licenses, and loads them only from study components', () => {
    for (const f of ['noto-serif-hebrew-var.woff2', 'gentium-book-plus-400-greek.woff2', 'gentium-book-plus-400-greek-ext.woff2', 'OFL-noto-serif-hebrew.txt', 'OFL-gentium-book-plus.txt'])
      expect(existsSync(path.join(ROOT, 'public/fonts', f)), f).toBe(true);
    const css = read('src/app/orig-fonts.css');
    expect(css).toMatch(/unicode-range/);
    expect(css).not.toMatch(/https?:/);
    expect(read('src/app/[lang]/layout.tsx')).not.toMatch(/orig-fonts/);
    expect(read('src/components/word-study/word-reader.tsx')).toMatch(/orig-fonts\.css/);
  });
});

describe('credits and Lesson 8 wording (F24 F28)', () => {
  it('credits counts to the BSB tables and definitions to STEP, with Abbott-Smith 1922', () => {
    for (const lang of ['en', 'es', 'pt'] as const) {
      const c = readerLabels(lang, { title: '', readAll: '', fold: '' }).credit;
      expect(c).toMatch(/Berean Standard Bible/);
      expect(c).toMatch(/Abbott-Smith.*1922/);
      expect(F.credit[lang]).toMatch(/Berean Standard Bible/);
      expect(F.credit[lang]).toMatch(/Abbott-Smith.*1922/);
      expect(F.credit[lang]).not.toMatch(/Words and counts|Palabras y conteos|Palavras e contagens/);
    }
  });
  it('Lesson 8 drops the butterfly and the mat; Lesson 17 counts verbs, not English words', () => {
    const l8 = read('content/study/lesson-08.md');
    expect(l8).not.toMatch(/Butterfly|released from his mat/);
    expect(l8).toMatch(/context picks/);
    for (const f of ['lesson-17.md', 'lesson-17.es.md', 'lesson-17.pt.md']) {
      const s = read(`content/study/${f}`);
      expect(s, f).not.toMatch(/splanchnizomai\*: literal/);
      expect(s, f).toMatch(/Greek verbs|verbos griegos|verbos gregos/);
    }
  });
});
