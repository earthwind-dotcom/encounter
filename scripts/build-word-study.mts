/**
 * Builds the word-study data from the files `npm run bible:fetch` downloads (see
 * content/bible/sources.json). Writes, all under content/bible:
 *
 *   bsb/<BOOK>.json            { "<ch>": { "<v>": "verse text" } }  (same shape as web/)
 *   bsb-words/<BOOK>.json      { "forms": [[original word, transliteration, parsing, aramaic?], ...],
 *                                "verses": { "<ch>": { "<v>": [[start, end, strong, form, order], ...] } } }
 *                              start/end: the English span in the verse text (-1 when the word is
 *                              not rendered in English); strong: Strong's number (0 when none);
 *                              form: index into this book's forms; parsing: index into parsing.json;
 *                              order: position in the Hebrew/Greek word order of the verse;
 *                              aramaic: a trailing 1 on a form the BSB marks as Aramaic (Daniel 2:4b-7:28,
 *                              Ezra 4:8-6:18 and 7:12-26, Jeremiah 10:11).
 *   bsb-notes.json             { "MRK 1:1": ["note", ...] }  the BSB's translation and manuscript notes
 *   parsing.json               ["Noun - feminine singular", ...]
 *   lexicon/{hebrew,greek}.json { "<strong>": { lemma, translit, gloss, senses?, def, homonyms? } }
 *   concordance/{hebrew,greek}.json { "<strong>": [verseKey, ...] }  verseKey = book*1e6 + ch*1e3 + v,
 *                              book being the 1-based canonical index in BOOK_CODES
 *
 * Old Testament words are Hebrew Strong's numbers (Aramaic included, and flagged per form), New
 * Testament words Greek.
 * Notes and definitions keep only *italic*, **bold** and line breaks.
 *
 * Run: npm run bible:build
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BOOK_CODES, BOOK_NAMES } from '../src/lib/bible-books.ts';
import { buildEntry, stems, type LexEntry, type LexRow } from '../src/lib/lexicon-senses.ts';

const ROOT = process.cwd();
const SRC = path.join(ROOT, '.dev/bible-sources');
const OUT = path.join(ROOT, 'content/bible');

// Turns the sources' small amount of HTML into plain text with *italic* / **bold**.
export function sanitize(html: string): string {
  return html
    .replace(/\|/g, '"')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?i>/gi, '*')
    .replace(/<\/?b>/gi, '**')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/__/g, '')
    .replace(/\*\*\s*\*\*/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Verse-number markers (<span class=|reftext|>…</span>) are layout, not text.
const stripTags = (s: string) => s.replace(/<span class=\|reftext\|>[\s\S]*?<\/span>/g, ' ').replace(/<[^>]*>/g, '').replace(/\|/g, '"');
const OPENERS = /[“‘(\[—]$/;
// Tidies one English cell: no space inside quotes/brackets or around em dashes, no stray hyphen.
const tidy = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/(^|\s)-(?=\s|$)/g, '$1')
    .replace(/\s*—\s*/g, '—')
    .replace(/([“‘(]) /g, '$1')
    .replace(/ ([,.;:!?”’)])/g, '$1')
    .trim();

type Word = [number, number, number, number, number];
/** [original, transliteration, parsing index] plus a trailing 1 when the word is Aramaic. */
type Form = [string, string, number] | [string, string, number, 1];
type Book<T> = Record<string, Record<string, T>>;

// ---------------------------------------------------------------- BSB tables
// NFC, so Greek accents match between sources (the tables use oxia, the lexicons tonos).
const rows = readFileSync(path.join(SRC, 'bsb_tables.tsv'), 'utf8').normalize('NFC').split(/\r?\n/);
const header = rows[0].split('\t');
const col = (name: string) => {
  const i = header.findIndex((h) => h.trim() === name);
  if (i < 0) throw new Error(`bsb_tables.tsv: no column "${name}" (got ${header.join(' | ')})`);
  return i;
};
const C = {
  heb: col('Heb Sort'), grk: col('Greek Sort'), lang: col('Language'), word: col('WLC / Nestle Base TR RP WH NE NA SBL'),
  translit: col('Translit'), strH: col('Str Heb'), strG: col('Str Grk'), verse: col('VerseId'),
  begQ: col('begQ'), eng: col('BSB version'), pnc: col('pnc'), endQ: col('endQ'), notes: col('footnotes'), end: col('End text'),
};
// Two "Parsing" columns: short code, then the spelled-out form. Use the spelled-out one.
const parseCols = header.map((h, i) => (h.trim() === 'Parsing' ? i : -1)).filter((i) => i >= 0);
const parseFull = parseCols.at(-1)!;

const nameToCode = new Map<string, string>(BOOK_NAMES.map((n, i) => [n, BOOK_CODES[i]]));
const texts: Record<string, Book<string>> = {};
const words: Record<string, Book<Word[]>> = {};
const notes: Record<string, string[]> = {};
const forms: Record<string, Form[]> = {};
const formIndex: Record<string, Map<string, number>> = {};
const parsing: string[] = [];
const parsingIndex = new Map<string, number>();
const renderings: Record<number, Map<string, number>> = {};
const concordance = { hebrew: new Map<number, Set<number>>(), greek: new Map<number, Set<number>>() };

let cur: { code: string; ch: string; v: string; key: number; text: string; words: Word[]; sort: number[]; lastSpan: [number, number]; pending: number[] } | null = null;

function flush() {
  if (!cur) return;
  // Original-language order: rank this verse's words by their Hebrew or Greek sort key.
  const order = cur.sort.map((s, i) => [s, i]).sort((a, b) => a[0] - b[0]);
  order.forEach(([, i], rank) => (cur!.words[i][4] = rank));
  // Verses the BSB omits (Acts 8:37 and the like) have no text; their notes stay in bsb-notes.json.
  if (cur.text.trim()) {
    ((texts[cur.code] ??= {})[cur.ch] ??= {})[cur.v] = cur.text.trim();
    ((words[cur.code] ??= {})[cur.ch] ??= {})[cur.v] = cur.words;
  }
  cur = null;
}

for (let r = 1; r < rows.length; r++) {
  const f = rows[r].split('\t');
  if (f.length < header.length - 2) continue;
  const verseId = f[C.verse]?.trim();
  if (verseId) {
    flush();
    const m = verseId.match(/^(.+) (\d+):(\d+)$/);
    const code = m && nameToCode.get(m[1]);
    if (!m || !code) throw new Error(`Unknown verse id "${verseId}" on row ${r + 1}`);
    const book = (BOOK_CODES as readonly string[]).indexOf(code) + 1;
    cur = { code, ch: m[2], v: m[3], key: book * 1e6 + +m[2] * 1e3 + +m[3], text: '', words: [], sort: [], lastSpan: [-1, -1], pending: [] };
  }
  if (!cur) continue;
  const lang = f[C.lang]?.trim();
  const original = f[C.word]?.trim();
  if (![C.word, C.eng, C.begQ, C.pnc, C.endQ, C.end].some((i) => stripTags(f[i] ?? '').trim())) continue;

  const note = sanitize(f[C.notes] ?? '');
  if (note) (notes[`${cur.code} ${cur.ch}:${cur.v}`] ??= []).push(note);

  // English: [supplied] and {added} words keep their text without the brackets.
  const append = (piece: string, glue: boolean) => {
    if (!piece) return;
    const needsSpace = cur!.text && !glue && !/\s$/.test(cur!.text) && !OPENERS.test(cur!.text) && !/^[”’),.;:!?]/.test(piece);
    cur!.text += (needsSpace ? ' ' : '') + piece;
  };
  append(stripTags(f[C.begQ] ?? '').replace(/[[\]]/g, '').trim(), false);
  const rawEng = stripTags(f[C.eng] ?? '').replace(/[[\]{}]/g, '').replace(/\s+/g, ' ').trim();
  // An opening bracket or quote can share a cell with "vvv" (Luke 9:33 "( vvv"): keep the opener.
  const fwd = /^([“‘(]*)\s*vvv$/.exec(rawEng);
  if (fwd?.[1]) append(fwd[1], false);
  const eng = fwd ? 'vvv' : rawEng === '-' || rawEng === '. . .' ? rawEng : tidy(rawEng);
  // "- " = not rendered in English; ". . ." = folded into the previous English phrase;
  // "vvv" = folded into the next one.
  let span: [number, number] = [-1, -1];
  const forward = eng === 'vvv';
  if (eng === '. . .' || eng === '...') span = cur.lastSpan;
  else if (eng && eng !== '-' && !forward) {
    append(eng, false);
    span = [cur.text.length - eng.length, cur.text.length];
    cur.lastSpan = span;
    for (const i of cur.pending) [cur.words[i][0], cur.words[i][1]] = span;
    cur.pending = [];
  }
  const pnc = stripTags(f[C.pnc] ?? '').replace(/\s+/g, '');
  if (/^[—]/.test(pnc)) cur.text = cur.text.replace(/\s+$/, '');
  append(pnc, true);
  append(stripTags(f[C.endQ] ?? '').replace(/[[\]\s]/g, ''), true);
  append(stripTags(f[C.end] ?? '').replace(/[[\]\s]/g, ''), true);

  if (!original) continue;
  const language = lang === 'Greek' ? 'greek' : 'hebrew';
  const strong = Number((language === 'greek' ? f[C.strG] : f[C.strH])?.trim()) || 0;
  const parse = f[parseFull]?.trim() ?? '';
  let pi = parsingIndex.get(parse);
  if (pi === undefined) {
    pi = parsing.push(parse) - 1;
    parsingIndex.set(parse, pi);
  }
  const form: Form = lang === 'Aramaic' ? [original, f[C.translit]?.trim() ?? '', pi, 1] : [original, f[C.translit]?.trim() ?? '', pi];
  const fk = form.join('\t');
  const bookForms = (forms[cur.code] ??= []);
  const bookIndex = (formIndex[cur.code] ??= new Map());
  let fi = bookIndex.get(fk);
  if (fi === undefined) {
    fi = bookForms.push(form) - 1;
    bookIndex.set(fk, fi);
  }
  if (forward) cur.pending.push(cur.words.length);
  cur.words.push([span[0], span[1], strong, fi, 0]);
  cur.sort.push(Number(language === 'greek' ? f[C.grk] : f[C.heb]) || cur.sort.length);
  if (strong && language === 'hebrew' && span[0] >= 0) {
    // How the BSB renders each number, by word stem: evidence for which homonym is the common word.
    const counts = (renderings[strong] ??= new Map());
    for (const st of new Set(stems(eng))) counts.set(st, (counts.get(st) ?? 0) + 1);
  }
  if (strong) {
    const set = concordance[language].get(strong) ?? new Set<number>();
    set.add(cur.key);
    concordance[language].set(strong, set);
  }
}
flush();

// ---------------------------------------------------------------- STEPBible lexicons
// Extended Strong's splits one classic number into homonyms, senses and names. The BSB tags the
// classic number, so src/lib/lexicon-senses.ts folds the rows into one entry: the best plain sense
// leads, other senses of the same word follow, names are dropped, homonyms are kept apart.
function lexicon(file: string, prefix: 'G' | 'H') {
  const rows: Record<string, LexRow[]> = {};
  for (const line of readFileSync(path.join(SRC, file), 'utf8').normalize('NFC').split(/\r?\n/)) {
    const f = line.split('\t');
    const m = f[0]?.match(new RegExp(`^${prefix}(\\d{4,5})([a-zA-Z]?)$`));
    if (!m || f.length < 7) continue;
    const n = String(Number(m[1]));
    const relation = (f[1] ?? '').replace(/^\S+\s*=\s*/, '').trim();
    (rows[n] ??= []).push({ hom: m[2].toLowerCase(), relation, lemma: f[3].trim(), translit: f[4].trim(), morph: f[5]?.trim() ?? '', gloss: f[6].trim(), def: sanitize(f[7] ?? '') });
  }
  const out: Record<string, LexEntry> = {};
  for (const [n, list] of Object.entries(rows)) out[n] = buildEntry(list, prefix === 'H' ? (st) => renderings[+n]?.get(st) ?? 0 : undefined);
  return out;
}
const lex = { greek: lexicon('TBESG.txt', 'G'), hebrew: lexicon('TBESH.txt', 'H') };

// ---------------------------------------------------------------- write
for (const dir of ['bsb', 'bsb-words', 'lexicon', 'concordance']) {
  rmSync(path.join(OUT, dir), { recursive: true, force: true });
  mkdirSync(path.join(OUT, dir), { recursive: true });
}
const write = (rel: string, data: unknown) => writeFileSync(path.join(OUT, rel), JSON.stringify(data));
for (const code of Object.keys(texts)) {
  write(`bsb/${code}.json`, texts[code]);
  write(`bsb-words/${code}.json`, { forms: forms[code] ?? [], verses: words[code] });
}
write('bsb-notes.json', notes);
write('parsing.json', parsing);
for (const lang of ['hebrew', 'greek'] as const) {
  write(`lexicon/${lang}.json`, lex[lang]);
  const conc: Record<string, number[]> = {};
  for (const [n, set] of [...concordance[lang]].sort((a, b) => a[0] - b[0])) conc[n] = [...set].sort((a, b) => a - b);
  write(`concordance/${lang}.json`, conc);
}

const used = (lang: 'hebrew' | 'greek') => [...concordance[lang].keys()];
const missing = (lang: 'hebrew' | 'greek') => used(lang).filter((n) => !lex[lang][n]);
console.log(`BSB: ${Object.keys(texts).length} books, ${Object.values(words).flatMap((b) => Object.values(b).flatMap((c) => Object.values(c))).flat().length} words, ${Object.keys(notes).length} verses with notes`);
for (const lang of ['hebrew', 'greek'] as const)
  console.log(`${lang}: ${Object.keys(lex[lang]).length} lexicon entries, ${used(lang).length} Strong's numbers used, ${missing(lang).length} missing from the lexicon${missing(lang).length ? ` (${missing(lang).slice(0, 12).join(', ')}…)` : ''}`);
