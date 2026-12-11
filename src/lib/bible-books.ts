/**
 * The 66 books in canonical order: USFM codes (the file names in content/bible/*) and the names the
 * Berean Standard Bible uses. Shared by the build script and the word-study lookups, so it has no
 * server-only import.
 */
export const BOOK_CODES = [
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB',
  'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP',
  'HAG', 'ZEC', 'MAL',
  'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM',
  'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
] as const;

export const BOOK_NAMES = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings',
  '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalm', 'Proverbs', 'Ecclesiastes',
  'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah',
  'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews',
  'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
] as const;

export type BookCode = (typeof BOOK_CODES)[number];

/** Malachi is book 39; everything after it is the New Testament (Greek). */
export const isNewTestament = (code: string) => BOOK_CODES.indexOf(code as BookCode) >= 39;

/**
 * Spanish names, the Reina-Valera / NVI convention. Psalms is "Salmo", the way a single psalm is
 * cited ("Salmo 23"), to match the English list's "Psalm".
 */
export const BOOK_NAMES_ES = [
  'Génesis', 'Éxodo', 'Levítico', 'Números', 'Deuteronomio', 'Josué', 'Jueces', 'Rut', '1 Samuel', '2 Samuel', '1 Reyes',
  '2 Reyes', '1 Crónicas', '2 Crónicas', 'Esdras', 'Nehemías', 'Ester', 'Job', 'Salmo', 'Proverbios', 'Eclesiastés',
  'Cantares', 'Isaías', 'Jeremías', 'Lamentaciones', 'Ezequiel', 'Daniel', 'Oseas', 'Joel', 'Amós', 'Abdías', 'Jonás',
  'Miqueas', 'Nahúm', 'Habacuc', 'Sofonías', 'Hageo', 'Zacarías', 'Malaquías',
  'Mateo', 'Marcos', 'Lucas', 'Juan', 'Hechos', 'Romanos', '1 Corintios', '2 Corintios', 'Gálatas', 'Efesios',
  'Filipenses', 'Colosenses', '1 Tesalonicenses', '2 Tesalonicenses', '1 Timoteo', '2 Timoteo', 'Tito', 'Filemón', 'Hebreos',
  'Santiago', '1 Pedro', '2 Pedro', '1 Juan', '2 Juan', '3 Juan', 'Judas', 'Apocalipsis',
] as const;

/** Brazilian Portuguese names, the Almeida / NVI convention ("Salmos 23" is how Brazil cites a psalm). */
export const BOOK_NAMES_PT = [
  'Gênesis', 'Êxodo', 'Levítico', 'Números', 'Deuteronômio', 'Josué', 'Juízes', 'Rute', '1 Samuel', '2 Samuel', '1 Reis',
  '2 Reis', '1 Crônicas', '2 Crônicas', 'Esdras', 'Neemias', 'Ester', 'Jó', 'Salmos', 'Provérbios', 'Eclesiastes',
  'Cântico dos Cânticos', 'Isaías', 'Jeremias', 'Lamentações', 'Ezequiel', 'Daniel', 'Oseias', 'Joel', 'Amós', 'Obadias',
  'Jonas', 'Miqueias', 'Naum', 'Habacuque', 'Sofonias', 'Ageu', 'Zacarias', 'Malaquias',
  'Mateus', 'Marcos', 'Lucas', 'João', 'Atos', 'Romanos', '1 Coríntios', '2 Coríntios', 'Gálatas', 'Efésios',
  'Filipenses', 'Colossenses', '1 Tessalonicenses', '2 Tessalonicenses', '1 Timóteo', '2 Timóteo', 'Tito', 'Filemom', 'Hebreus',
  'Tiago', '1 Pedro', '2 Pedro', '1 João', '2 João', '3 João', 'Judas', 'Apocalipse',
] as const;

const NAMES_BY_LANG = { en: BOOK_NAMES, es: BOOK_NAMES_ES, pt: BOOK_NAMES_PT } as const;
type NameLang = keyof typeof NAMES_BY_LANG;

/**
 * Other spellings and the usual abbreviations, by book code. Abbreviations that mean different
 * books in Spanish and Portuguese are left out ("Jn" is Juan in Spanish but Jonas in Portuguese:
 * it stays Juan). "Jo" is João, the Brazilian abbreviation; "Jó" with its accent is Job.
 */
const ALIASES: Partial<Record<BookCode, string[]>> = {
  GEN: ['Gn', 'Gen', 'Gén'],
  EXO: ['Éx', 'Êx', 'Ex', 'Exod'],
  LEV: ['Lv', 'Lev'],
  NUM: ['Nm', 'Núm', 'Num'],
  DEU: ['Dt', 'Deut'],
  JOS: ['Jos', 'Js'],
  JDG: ['Jue', 'Jz', 'Judg'],
  RUT: ['Rt'],
  '1SA': ['1 Sam', '1 Sm'],
  '2SA': ['2 Sam', '2 Sm'],
  '1KI': ['1 Re', '1 Rs'],
  '2KI': ['2 Re', '2 Rs'],
  '1CH': ['1 Cr', '1 Chr', '1 Crón'],
  '2CH': ['2 Cr', '2 Chr', '2 Crón'],
  EZR: ['Esd', 'Ed'],
  NEH: ['Neh', 'Ne'],
  EST: ['Est', 'Et'],
  PSA: ['Psalms', 'Ps', 'Salmos', 'Salmo', 'Sal', 'Sl'],
  PRO: ['Pr', 'Prov', 'Pv'],
  ECC: ['Ec', 'Ecl', 'Eclesiastes', 'Eccl'],
  SNG: ['Song of Songs', 'Cantar de los Cantares', 'Cantar de los cantares', 'Cantar', 'Cnt', 'Cant', 'Cânticos', 'Cantares de Salomão', 'Ct'],
  ISA: ['Is', 'Isa'],
  JER: ['Jer', 'Jr'],
  LAM: ['Lm', 'Lam'],
  EZK: ['Ez', 'Ezek'],
  DAN: ['Dn', 'Dan'],
  HOS: ['Os', 'Oséias'],
  JOL: ['Jl'],
  AMO: ['Am'],
  OBA: ['Abd', 'Ob', 'Obad'],
  JON: ['Jon'],
  MIC: ['Mi', 'Miq', 'Mq', 'Miquéias'],
  NAM: ['Nah', 'Na'],
  HAB: ['Hab', 'Hc'],
  ZEP: ['Sof', 'Sf', 'Zeph'],
  HAG: ['Hag', 'Ag'],
  ZEC: ['Zac', 'Zc', 'Zech'],
  MAL: ['Mal', 'Ml'],
  MAT: ['Mt', 'Matt'],
  MRK: ['Mc', 'Mr', 'Mk'],
  LUK: ['Lc', 'Lk'],
  JHN: ['Jn', 'Jo'],
  ACT: ['Hch', 'At', 'Hechos de los Apóstoles', 'Atos dos Apóstolos'],
  ROM: ['Ro', 'Rom', 'Rm'],
  '1CO': ['1 Co', '1 Cor'],
  '2CO': ['2 Co', '2 Cor'],
  GAL: ['Gá', 'Gl', 'Gal'],
  EPH: ['Ef', 'Eph'],
  PHP: ['Flp', 'Fil', 'Fp', 'Phil'],
  COL: ['Col', 'Cl'],
  '1TH': ['1 Ts', '1 Tes', '1 Thess'],
  '2TH': ['2 Ts', '2 Tes', '2 Thess'],
  '1TI': ['1 Ti', '1 Tim', '1 Tm'],
  '2TI': ['2 Ti', '2 Tim', '2 Tm'],
  TIT: ['Tit', 'Tt'],
  PHM: ['Flm', 'Fm', 'Phlm'],
  HEB: ['Heb', 'Hb'],
  JAS: ['Stg', 'Tg', 'Jas'],
  '1PE': ['1 Pe', '1 Pet'],
  '2PE': ['2 Pe', '2 Pet'],
  '1JN': ['1 Jn', '1 Jo'],
  '2JN': ['2 Jn', '2 Jo'],
  '3JN': ['3 Jn', '3 Jo'],
  JUD: ['Jud', 'Jd'],
  REV: ['Ap', 'Apoc', 'Rev'],
};

/** Lowercase with the accents taken off, as search does. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * How a typed book name is looked up: lowercase, one space after a leading 1/2/3 ("1Co" is
 * "1 co"), no trailing dot, and no "São"/"San"/"St." in front of a Gospel.
 */
export const bookKey = (name: string) =>
  name
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(/\.$/, '')
    .replace(/\s+/g, ' ')
    .replace(/^([123])\s*/, '$1 ')
    .replace(/^(?:são|san|santo|st\.?|saint) /, '');

/** Full names in every language: the set a misspelling is compared against. */
export const FULL_NAMES: { key: string; code: BookCode }[] = [];
const LOOKUP = new Map<string, BookCode>();
{
  const exact: [string, BookCode][] = [];
  BOOK_CODES.forEach((code, i) => {
    for (const names of Object.values(NAMES_BY_LANG)) exact.push([names[i], code]);
  });
  for (const [code, names] of Object.entries(ALIASES)) for (const n of names) exact.push([n, code as BookCode]);
  // Exact spellings win; the accent-free spelling is only added when it doesn't clash ("jó" is
  // Job, "jo" stays João).
  for (const [n, code] of exact) if (!LOOKUP.has(bookKey(n))) LOOKUP.set(bookKey(n), code);
  for (const [n, code] of exact) if (!LOOKUP.has(fold(bookKey(n)))) LOOKUP.set(fold(bookKey(n)), code);
  BOOK_CODES.forEach((code, i) => {
    for (const names of Object.values(NAMES_BY_LANG)) {
      const key = fold(bookKey(names[i]));
      if (!FULL_NAMES.some((f) => f.key === key)) FULL_NAMES.push({ key, code });
    }
  });
}

/** The book a typed name means, in English, Spanish or Portuguese, with or without accents. */
export function bookCode(name: string): BookCode | undefined {
  const key = bookKey(name);
  return LOOKUP.get(key) ?? LOOKUP.get(fold(key));
}

/** A book's name in the reader's language. */
export function bookName(code: string, lang: string): string {
  const i = BOOK_CODES.indexOf(code as BookCode);
  if (i < 0) return code;
  return NAMES_BY_LANG[(lang in NAMES_BY_LANG ? lang : 'en') as NameLang][i];
}
