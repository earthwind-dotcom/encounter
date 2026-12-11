import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { diagnosePassage, getPassage, localizeRef, parseRefs, refLabel } from '@/lib/bible';
import { BOOK_CODES, BOOK_NAMES, BOOK_NAMES_ES, BOOK_NAMES_PT, bookCode, bookName } from '@/lib/bible-books';
import { SUGGESTED_PASSAGES } from '@/lib/notebook';
import { LANGS } from '@/lib/i18n';

/** Every `example:` and `passage:` frontmatter value in content/**, by file. */
function frontmatterRefs(filter: (file: string) => boolean) {
  const out: { file: string; value: string }[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.md') && filter(e.name)) {
        const fm = readFileSync(p, 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
        for (const m of fm.matchAll(/^(?:example|passage):\s*(.+)$/gm)) out.push({ file: p, value: m[1].trim().replace(/^["']|["']$/g, '') });
      }
    }
  };
  walk(path.join(process.cwd(), 'content'));
  return out;
}

describe('passage references', () => {
  it('reads books, ranges, cross-chapter ranges and same-book continuations', () => {
    const refs = parseRefs('Mark 11:15–18 (the temple), then the trial in Mark 14:53–65 and 15:1–15.');
    expect(refs.map((r) => r.label)).toEqual(['Mark 11:15–18', 'Mark 14:53–65', 'Mark 15:1–15']);
    expect(parseRefs('Mark 10:45; Romans 3:21–26; Isaiah 52:13–53:12.').map((r) => r.label)).toEqual(['Mark 10:45', 'Romans 3:21–26', 'Isaiah 52:13–53:12']);
    expect(parseRefs('John 1:1–14; 2 Timothy 3:16; Luke 24:27.').map((r) => r.book)).toEqual(['JHN', '2TI', 'LUK']);
  });
  it('ignores non-biblical references', () => {
    expect(parseRefs('Mark 1:1–15, alongside Tacitus (*Annals* 15.44) and Josephus (*Antiquities* 18.3.3).').map((r) => r.label)).toEqual(['Mark 1:1–15']);
  });
  it('returns the verses, across a chapter break', () => {
    const [isa] = parseRefs('Isaiah 52:13–53:12');
    const v = getPassage(isa);
    expect(v[0]).toMatchObject({ chapter: 52, verse: 13 });
    expect(v.at(-1)).toMatchObject({ chapter: 53, verse: 12 });
    expect(v).toHaveLength(15);
  });
  it('every session passage resolves to real verses', async () => {
    const { getSessions } = await import('@/lib/content');
    for (const s of getSessions('en')) {
      const refs = parseRefs(s.passage);
      expect(refs.length, `session ${s.n}`).toBeGreaterThan(0);
      for (const r of refs) expect(getPassage(r).length, r.label).toBeGreaterThan(0);
    }
  });
});

describe('Spanish and Portuguese book names', () => {
  it('has all 66 books in every language, each name resolving back to its own book', () => {
    for (const names of [BOOK_NAMES, BOOK_NAMES_ES, BOOK_NAMES_PT]) {
      expect(names).toHaveLength(66);
      names.forEach((n, i) => expect(bookCode(n), n).toBe(BOOK_CODES[i]));
    }
  });
  it('reads accented and unaccented names, abbreviations and "São"', () => {
    const cases: [string, string][] = [
      ['Éxodo 20:1–17', 'EXO'], ['Exodo 20:1', 'EXO'], ['Êxodo 20:1–17', 'EXO'], ['Gênesis 1:1', 'GEN'], ['Génesis 1:1', 'GEN'],
      ['Jonás 2:1–10', 'JON'], ['Jonas 2:1', 'JON'], ['João 1:1–14', 'JHN'], ['Joao 3:16', 'JHN'], ['Jo 3:16', 'JHN'], ['Jó 1:1', 'JOB'],
      ['Job 1:1', 'JOB'], ['Salmo 23:1', 'PSA'], ['Salmos 23:1', 'PSA'], ['Sal 23:1', 'PSA'], ['Sl 23:1', 'PSA'], ['Cantares 2:1', 'SNG'],
      ['Cântico dos Cânticos 2:1', 'SNG'], ['Cantar de los Cantares 2:1', 'SNG'], ['Song of Songs 2:1', 'SNG'], ['Song of Solomon 2:1', 'SNG'],
      ['1 Coríntios 13:4', '1CO'], ['1Co 13:4', '1CO'], ['1 Corintios 13:4', '1CO'], ['Hch 2:42', 'ACT'], ['Atos 2:42', 'ACT'],
      ['Apocalipsis 21:1', 'REV'], ['Apocalipse 21:1', 'REV'], ['Ap 21:1', 'REV'], ['São Mateus 5:3', 'MAT'], ['San Juan 3:16', 'JHN'],
      ['Gá 5:22', 'GAL'], ['Gl 5:22', 'GAL'], ['Stg 1:5', 'JAS'], ['Tiago 1:5', 'JAS'], ['Santiago 1:5', 'JAS'], ['Deuteronômio 6:4', 'DEU'],
      ['Juízes 6:1', 'JDG'], ['Lamentações 3:22', 'LAM'], ['Nahúm 1:7', 'NAM'], ['Filemom 1:1', 'PHM'], ['Filemón 1:1', 'PHM'],
    ];
    for (const [text, code] of cases) expect(parseRefs(text).map((r) => r.book), text).toEqual([code]);
  });
  it('reads whole chapters and chapter ranges', () => {
    const [ps] = parseRefs('Salmo 23');
    expect(ps).toMatchObject({ label: 'Salmo 23', book: 'PSA', from: [23, 1] });
    expect(getPassage(ps)).toHaveLength(6);
    expect(parseRefs('Marcos 1-16')[0]).toMatchObject({ label: 'Marcos 1–16', from: [1, 1], to: [16, 999] });
    expect(parseRefs('Annals 15.44')).toEqual([]);
  });
  it('labels a reference in the reader’s language', () => {
    expect(refLabel(parseRefs('Mark 4:35–41')[0], 'es')).toBe('Marcos 4:35–41');
    expect(refLabel(parseRefs('Exodus 20:1–17')[0], 'pt')).toBe('Êxodo 20:1–17');
    expect(localizeRef('John 1:1', 'pt')).toBe('João 1:1');
    expect(localizeRef('Marcos 2:1–12', 'en')).toBe('Mark 2:1–12');
    expect(bookName('SNG', 'es')).toBe('Cantares');
  });
  it('suggests the nearest book in the reader’s language', () => {
    expect(diagnosePassage('Apocalypsis 1:1', 'pt')).toMatchObject({ kind: 'book', suggestion: 'Apocalipse' });
    expect(diagnosePassage('Levitic 1:1', 'es')).toMatchObject({ kind: 'book', suggestion: 'Levítico' });
    expect(diagnosePassage('Exodo 20:1', 'pt')).toBeNull();
    expect(diagnosePassage('Exodos 20:1', 'pt')).toMatchObject({ suggestion: 'Êxodo' });
    expect(diagnosePassage('Éxodo 99', 'es')).toMatchObject({ kind: 'chapter', book: 'Éxodo' });
  });
  it('every example: and passage: in the .es.md and .pt.md content parses to real verses', () => {
    const refs = frontmatterRefs((f) => /\.(es|pt)\.md$/.test(f));
    expect(refs.length).toBeGreaterThan(20);
    for (const { file, value } of refs) {
      const parsed = parseRefs(value);
      expect(parsed.length, `${file}: ${value}`).toBeGreaterThan(0);
      for (const r of parsed) expect(getPassage(r).length, `${file}: ${r.label}`).toBeGreaterThan(0);
    }
  });
  it('every example: and passage: in the English content parses too', () => {
    for (const { file, value } of frontmatterRefs((f) => !/\.(es|pt)\.md$/.test(f))) expect(parseRefs(value).length, `${file}: ${value}`).toBeGreaterThan(0);
  });
  it('suggested passages have a title in every language', () => {
    for (const p of SUGGESTED_PASSAGES) for (const l of LANGS) expect(p.title[l], `${p.ref} ${l}`).toBeTruthy();
  });
});
