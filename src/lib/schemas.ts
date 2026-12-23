import { z } from 'zod';

/**
 * The shape of every content file's frontmatter (F188, F239). The loaders parse with these, so a
 * typo (`part: observ`, `kind: vidoe`, a notebook field with no id) fails the build with the file
 * and the field, instead of quietly dropping a lesson or shipping a video without captions.
 * `npm run check:content` runs the same schemas over every file in every language.
 *
 * Pure: zod only, no server-only, no aliases, so scripts/check-content.mts can import it with
 * Node's type stripping. The enum lists below mirror the label tables in study.ts, practices.ts,
 * content.ts and i18n.ts; tests/content-schemas.test.ts keeps them in step.
 *
 * Strictness: a page's top level allows keys this file doesn't know (other work in progress adds
 * fields; check:content lists them as notes, not failures). Nested items (standing claims,
 * notebook fields, related links, media, reading items) are strict: an unknown key there
 * is almost always a typo.
 */

export const LANG_KEYS = ['en', 'es', 'pt'] as const;
export const CONFIDENCE_KEYS = ['consensus', 'strong majority', 'debated', 'our read', 'rejected'] as const;
export const UNIT_KEYS = ['A', 'B', 'C', 'D'] as const;
export const SESSION_STATUS = ['outline', 'draft', 'reviewed', 'published'] as const;
export const QUESTION_STATUS = ['draft', 'published'] as const;
export const STUDY_PART_KEYS = ['start', 'observe', 'investigate', 'interpret', 'reflect', 'law', 'story', 'parable', 'poetry', 'prophecy', 'letter'] as const;
export const MOVE_KEYS = ['observe', 'investigate', 'interpret', 'reflect'] as const;
export const FIELD_KINDS = ['line', 'long', 'outline'] as const;
export const PRACTICE_KIND_KEYS = ['words', 'body', 'quiet', 'rest', 'hands', 'people', 'reading'] as const;
/** The two parts of Before your first night (src/lib/first-night-copy.ts FIRST_NIGHT_PARTS). */
export const LEADER_PART_KEYS = ['ready', 'care'] as const;
export const LIBRARY_SECTION_KEYS = ['reflections', 'roots', 'provenance', 'wonder', 'encounter', 'colophon'] as const;

/** A string with something in it. Not trimmed: the loaders get the text exactly as the file has it. */
const text = z.string().refine((s) => s.trim().length > 0, 'is empty');
/** Text YAML may read as a number ("15", "01"); kept as the string the file shows. */
const textish = z.union([z.string(), z.number()]).transform(String);
const posInt = z.number().int().positive();
/** A YAML date arrives as a Date; a quoted one as a string. Both become YYYY-MM-DD. */
const isoDate = z
  .union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.string()])
  .refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)), 'must be a date, YYYY-MM-DD');

/**
 * When a page first went up and when its meaning last changed (F201). Every content file carries
 * both, because Railway builds have no git history to read them from. Bump `updated` when you change
 * what a page says, not for a typo (CONTRIBUTING.md). A translation's dates are its own.
 */
export const DATES = { published: isoDate, updated: isoDate };

/** An internal link: a path on this site, or an absolute https URL. */
export const Href = z.string().refine((h) => h.startsWith('/') || /^https:\/\//.test(h), 'must start with / or https://');
export const Related = z.strictObject({ href: Href, label: text });

/** Where the lesson films are kept. Mirrors MEDIA_ORIGIN in src/lib/media.ts (tests/lesson-video.test.ts holds the two together). */
export const MEDIA_ORIGIN = 'https://media.encounter.understaffed.tech';
const onThisSite = (s: string) => /^\/(?!\/)/.test(s);
const mediaFile = (s: string) => onThisSite(s) || s.startsWith(`${MEDIA_ORIGIN}/`);

/**
 * A film or talk for a session or lesson (docs/MEDIA.md). The file is on this site (/media/...) or
 * in our own bucket; the page's policy plays nothing from anywhere else. A film may add a `tall`
 * (9:16) cut of the same length for a phone held upright, with a poster for each shape. Posters and
 * captions are small and stay on this site. Captions are required for a video so every film is accessible.
 */
export const Media = z
  .strictObject({
    kind: z.enum(['video', 'audio']),
    src: text,
    tall: text.optional(),
    poster: text.optional(),
    tallPoster: text.optional(),
    captions: text.optional(),
    minutes: z.number().positive().optional(),
  })
  .superRefine((m, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', message, path: [path] });
    const file = `must be a file on this site (/media/...) or in our bucket (${MEDIA_ORIGIN}/...)`;
    const here = 'must be a file on this site (/media/...)';
    if (!mediaFile(m.src)) issue('src', file);
    if (m.tall !== undefined && !mediaFile(m.tall)) issue('tall', file);
    for (const k of ['poster', 'tallPoster', 'captions'] as const) if (m[k] !== undefined && !onThisSite(m[k])) issue(k, here);
    if (m.kind === 'video' && !m.captions) issue('captions', 'a video needs captions (a .vtt file)');
    if (m.kind === 'audio' && (m.tall !== undefined || m.tallPoster !== undefined)) issue(m.tall !== undefined ? 'tall' : 'tallPoster', 'only a video has a tall cut');
    if (m.tallPoster !== undefined && m.tall === undefined) issue('tallPoster', 'is the poster of a tall cut: add tall, or take this out');
    if (m.tall !== undefined) for (const k of ['poster', 'tallPoster'] as const) if (m[k] === undefined) issue(k, 'a film with a tall cut needs both posters: poster (16:9) and tallPoster (9:16)');
  });

/** On a translation only: the hash of the English it was translated from (F240, src/lib/source-hash.ts). */
export const SourceHash = z.string().regex(/^[0-9a-f]{12}$/, 'must be the 12-character hash npm run i18n:stamp writes').optional();

/** A reading-list item: a bibliography key with an optional note, or a plain credit line. */
export const CiteItem = z.union([text, z.strictObject({ ref: text, note: z.string().optional() })]);

export const SessionMeta = z.looseObject({
  n: posInt,
  unit: z.enum(UNIT_KEYS),
  unitTitle: text,
  title: text,
  question: text,
  passage: text,
  practice: text,
  practiceSlug: text.optional(),
  /** Empty on the last session, which has no next step. */
  nextStep: z.string(),
  invitation: text.optional(),
  status: z.enum(SESSION_STATUS),
  minutes: posInt.optional(),
  media: Media.optional(),
  source: z.string().optional(),
  locked: z.boolean().optional(),
  ...DATES,
  source_hash: SourceHash,
});

/** Facilitator documents beside the sessions (gospel-plainly, group-kit). */
export const CourseDocMeta = z.looseObject({ title: text, audience: z.string().optional(), locked: z.boolean().optional(), ...DATES, source_hash: SourceHash });

export const NotebookFieldSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'must be lowercase letters, digits and dashes'),
  label: text,
  hint: z.string().optional(),
  kind: z.enum(FIELD_KINDS).optional(),
});

export const LessonMeta = z
  .looseObject({
    n: posInt,
    part: z.enum(STUDY_PART_KEYS),
    move: z.enum(MOVE_KEYS).optional(),
    /** Its place in its part, when that isn't the order of the numbers (Prophecy: 35, 37, 38, 39, 36, 40). */
    order: posInt.optional(),
    title: text,
    question: text,
    step: text,
    doTime: text,
    notebook: z.array(NotebookFieldSchema).optional(),
    example: text.optional(),
    media: Media.optional(),
    ...DATES,
    source_hash: SourceHash,
  })
  .superRefine((l, ctx) => {
    const ids = (l.notebook ?? []).map((f) => f.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) ctx.addIssue({ code: 'custom', message: `notebook id "${dup}" is used twice`, path: ['notebook'] });
  });

export const QuestionMeta = z
  .looseObject({
    title: text,
    order: posInt,
    theme: text,
    short: text,
    standing: z.array(z.strictObject({ label: z.enum(CONFIDENCE_KEYS), claim: text })).min(1, 'needs at least one claim'),
    reading: z.array(CiteItem).min(1, 'needs at least one work'),
    related: z.array(Related).optional(),
    sessions: z.array(posInt).optional(),
    sessionsOptOut: text.optional(),
    status: z.enum(QUESTION_STATUS).optional(),
    ...DATES,
    source_hash: SourceHash,
  });

export const PracticeMeta = z.looseObject({
  title: text,
  order: posInt,
  kind: z.enum(PRACTICE_KIND_KEYS),
  time: text,
  short: text,
  passage: z.string().optional(),
  sources: z.array(CiteItem).optional(),
  related: z.array(Related).optional(),
  ...DATES,
  source_hash: SourceHash,
});

const Strong = z.string().regex(/^[GH]\d+[A-Za-z]?$/, 'must be a Strong’s number like G4561 or H1320');
export const WordFamilyMeta = z.looseObject({
  title: text,
  order: posInt,
  short: text,
  words: z.array(z.strictObject({ strong: Strong, note: text })).min(1),
  verses: z.array(z.strictObject({ ref: text, strong: Strong })),
  sources: z.array(CiteItem).optional(),
  ...DATES,
  source_hash: SourceHash,
});

/** The kinds of word-study mistake a lexicon note warns about (src/lib/lexicon-note-copy.ts names them). */
export const LEXICON_NOTE_KINDS = ['root', 'totality', 'anachronism', 'distinction', 'outdated'] as const;

/** content/lexicon-notes.json: short "watch out" notes shown in the tap-a-word panel (F25). */
export const LexiconNotesSchema = z.array(
  z.strictObject({
    strong: z.array(Strong).min(1),
    kind: z.enum(LEXICON_NOTE_KINDS),
    label: z.enum(CONFIDENCE_KEYS),
    /** The verse the note is tied to; it must use one of the note's words (tests/lexicon-notes.test.ts). */
    verse: text,
    text: z.strictObject({ en: text, es: text, pt: text }),
  }),
);

export const FollowMeta = z.looseObject({
  title: text,
  kicker: z.string().optional(),
  /** 'first-weeks' for the new-follower track; absent for a page that stands on its own. */
  track: z.string().optional(),
  order: posInt,
  short: text,
  practice: z.strictObject({ title: text, body: text }).optional(),
  prompt: z.strictObject({ label: text, hint: z.string().optional(), placeholder: z.string().optional() }).optional(),
  sources: z.array(CiteItem).optional(),
  ...DATES,
  source_hash: SourceHash,
});

/** A leader piece (content/leaders), such as Before your first night (F125). */
export const LeaderMeta = z.strictObject({
  title: text,
  /** 'first-night' so far. */
  track: text,
  part: z.enum(LEADER_PART_KEYS),
  order: posInt,
  minutes: posInt,
  /** One line under the title on the path. */
  question: text,
  short: text,
  checklist: z.array(text).min(3).max(5),
  try: z.strictObject({ title: text, body: text, href: Href, link: text }),
  from: z.array(Related).min(1),
  ...DATES,
  source_hash: SourceHash,
});

export const AboutMeta = z.looseObject({
  title: text,
  n: textish.optional(),
  ref: z.string().optional(),
  eyebrow: z.string().optional(),
  lede: z.string().optional(),
  revised: z.string().optional(),
  ...DATES,
  source_hash: SourceHash,
});

const Localized = z.partialRecord(z.enum(LANG_KEYS), z.string()).refine((l) => !!l.en, { message: 'needs an English title', path: ['en'] });

/** content/library/<section>/<slug>.html frontmatter: one imported article, all its languages in one HTML body. */
export const LibraryArticleMeta = z.strictObject({
  id: text,
  n: textish,
  order: posInt,
  title: Localized,
  ref: z.string(),
  langs: z.array(z.enum(LANG_KEYS)).min(1),
  ...DATES,
});
export const LibrarySectionsSchema = z.array(z.strictObject({ id: z.enum(LIBRARY_SECTION_KEYS), note: z.partialRecord(z.enum(LANG_KEYS), z.string()) }));

export const BibEntrySchema = z.strictObject({
  /** The key pages cite with `ref:`. */
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'ids are lowercase-with-dashes'),
  author: text.optional(),
  title: text,
  year: z.string().optional(),
  publisher: z.string().optional(),
  edition: z.string().optional(),
  series: z.string().optional(),
  volume: z.string().optional(),
  volumeTitle: z.string().optional(),
  contributors: z.string().optional(),
  originalYear: z.string().optional(),
  type: z.enum(['book', 'article', 'primary', 'reference', 'statement']).optional(),
  journal: z.string().optional(),
  pages: z.string().optional(),
  aliases: z.array(text).optional(),
  localized: z.partialRecord(z.enum(LANG_KEYS), z.strictObject({ author: z.string().optional(), title: z.string().optional(), original: z.string().optional() })).optional(),
  notes: z.string().optional(),
});
export const BibliographySchema = z.array(BibEntrySchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  list.forEach((e, i) => {
    if (seen.has(e.id)) ctx.addIssue({ code: 'custom', message: `id "${e.id}" is listed twice`, path: [i, 'id'] });
    seen.add(e.id);
  });
});

/** A content file that broke its schema. The message names the file and every bad field. */
export class ContentError extends Error {
  readonly file: string;
  readonly problems: string[];
  constructor(file: string, problems: string[]) {
    super(`${file}\n${problems.map((p) => `  ${p}`).join('\n')}`);
    this.name = 'ContentError';
    this.file = file;
    this.problems = problems;
  }
}

/** One line per zod issue: `field.path: message`. */
export function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const where = i.path.length ? i.path.map(String).join('.') : '(top level)';
    return `${where}: ${i.message}`;
  });
}

/** Parses frontmatter (or a JSON file) against its schema, throwing a ContentError that names the file. */
export function parseContent<S extends z.ZodType>(schema: S, data: unknown, file: string): z.output<S> {
  const r = schema.safeParse(data);
  if (!r.success) throw new ContentError(file, describeIssues(r.error));
  return r.data;
}

/** The top-level keys of a loose schema that the file uses but the schema doesn't name. */
export function unknownKeys(schema: z.ZodType, data: unknown): string[] {
  const shape = (schema as unknown as { shape?: Record<string, unknown>; def?: { schema?: { shape?: Record<string, unknown> } } }).shape;
  if (!shape || !data || typeof data !== 'object') return [];
  return Object.keys(data).filter((k) => !(k in shape));
}
