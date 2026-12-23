import 'server-only';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { Marked } from 'marked';
import { CONFIDENCE, confInnerHtml, isConfidence, type Lang } from './i18n';
import { annotateStanding } from './annotate';
import { expandDirectives } from './lesson-blocks';
import { smartQuotes, smartQuotesHtml } from './typography';
import { citedWorks, citeLines, type BibEntry } from './bibliography';
import { readContentFile } from './frontmatter';
import { AboutMeta, CourseDocMeta, LibraryArticleMeta, LibrarySectionsSchema, parseContent, QuestionMeta, SessionMeta } from './schemas';

/**
 * Everything the app publishes lives in /content and is read at build or request time:
 *   - library/<section>/<slug>.html   46 articles imported from Marginalia, one file each (F242)
 *   - course/*.md         the 13 sessions (scripts/import-vault.mts), participant + facilitator
 *   - questions/*.md      Hard Questions, written for the platform; <slug>.es.md for Spanish
 */
const CONTENT = path.join(process.cwd(), 'content');

// ---------- markdown, with confidence labels ----------

const marked = new Marked({ gfm: true, breaks: false });

/**
 * `[consensus]`, `*[debated: the two views]*`, `[my read]` become the confidence badge.
 * The vault writes "my read" (the facilitator's voice); the site calls it "Our read".
 */
const LABEL_RE = /\*?\[(consensus|strong majority|debated|my read|our read|rejected)([^\]]*)\]\*?(?!\()/gi;

export function withBadges(md: string, lang: Lang = 'en'): string {
  return md.replace(LABEL_RE, (_, raw: string, rest: string) => {
    const key = raw.toLowerCase() === 'my read' ? 'our read' : raw.toLowerCase();
    const label = isConfidence(key) ? CONFIDENCE[key][lang] : raw;
    const tail = rest.replace(/^[:;,]\s*/, '').trim();
    return `<span class="conf"${isConfidence(key) ? ` data-conf="${key}"` : ''}>${confInnerHtml(label, lang)}</span>${tail ? `<span class="conf-note">${tail}</span>` : ''}`;
  });
}

/** The same labels as plain words ("Our read: ..."), for search snippets and other text-only places. */
export function labelsAsText(md: string, lang: Lang = 'en'): string {
  return md.replace(LABEL_RE, (_, raw: string, rest: string) => {
    const key = raw.toLowerCase() === 'my read' ? 'our read' : raw.toLowerCase();
    const label = isConfidence(key) ? CONFIDENCE[key][lang] : raw;
    const tail = rest.replace(/^[:;,]\s*/, '').trim();
    return tail ? `(${label}: ${tail})` : `(${label})`;
  });
}

/** Markdown to HTML, with the confidence badges, the lesson blocks and smart quotes (F138). */
export const renderMarkdown = (md: string, lang: Lang = 'en') =>
  smartQuotesHtml(marked.parse(expandDirectives(withBadges(md, lang), (inner) => marked.parse(inner) as string)) as string);

// ---------- library ----------

export type Localized = Partial<Record<Lang, string>>;
export interface LibraryArticle {
  id: string;
  slug: string;
  n: string;
  title: Localized;
  ref: string;
  langs: Lang[];
  html: string;
  text: string;
  /** YYYY-MM-DD: when this file (in this language) first went up, and when its meaning last changed. */
  published: string;
  updated: string;
}
export interface LibrarySection {
  note: Localized;
  articles: LibraryArticle[];
}

export const LIBRARY_SECTIONS = {
  // Ordered for someone outside the faith: where the texts came from and what the words meant
  // come before the sermons, which are written for people who already follow Jesus.
  provenance: { name: 'Provenance', blurb: { en: 'Where the texts came from, and how they reached us.', es: 'De dónde vienen los textos y cómo nos llegaron.', pt: 'De onde vieram os textos e como chegaram até nós.' } },
  roots: { name: 'Roots', blurb: { en: 'Word studies: what the original words actually carried.', es: 'Estudios de palabras: lo que de verdad cargaban las palabras originales.', pt: 'Estudos de palavras: o que as palavras originais realmente carregavam.' } },
  reflections: {
    name: 'Reflections',
    blurb: { en: 'Sermons, printed with the research they rest on.', es: 'Sermones, publicados con la investigación en la que se apoyan.', pt: 'Sermões, publicados com a pesquisa em que se apoiam.' },
    audience: {
      en: 'Written for people who already follow Jesus. The working behind each one is shown at the end.',
      es: 'Escritos para personas que ya siguen a Jesús. El trabajo detrás de cada uno se muestra al final.',
      pt: 'Escritos para pessoas que já seguem Jesus. O trabalho por trás de cada um aparece no final.',
    },
  },
} as const;
export type LibraryKey = keyof typeof LIBRARY_SECTIONS;

/** Who a Library section is written for, when that isn't everyone. */
export function libraryAudience(key: string, lang: Lang): string | null {
  const s = (LIBRARY_SECTIONS as Record<string, { audience?: Partial<Record<Lang, string>> }>)[key];
  return s?.audience ? s.audience[lang] ?? s.audience.en ?? null : null;
}

const ENTITIES: Record<string, string> = {
  amp: '&', nbsp: ' ', hellip: '…', middot: '·', ndash: '–', ldquo: '“', rdquo: '”', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', iquest: '¿',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Eacute: 'É', agrave: 'à', acirc: 'â', ecirc: 'ê', ocirc: 'ô',
  atilde: 'ã', otilde: 'õ', ntilde: 'ñ', ccedil: 'ç', iuml: 'ï',
};
const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&([a-zA-Z]+);/g, (m, k: string) => ENTITIES[k] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
const clip = (s: string, max: number) => (s.length <= max ? s : s.slice(0, s.lastIndexOf(' ', max)) + '…');

/**
 * The opening of an imported article for a preview: its first real paragraph, in the reader's
 * language when the article has one, without the eyebrow, title and research summary above it.
 */
export function libraryExcerpt(a: LibraryArticle, lang: Lang, max = 170): string {
  const from = (l: Lang) => {
    const i = a.html.indexOf(`<div class="l-${l}">`);
    return i < 0 ? null : a.html.slice(i).split(/<div class="l-(?:en|es|pt)">/)[1];
  };
  const html = from(lang) ?? from('en') ?? a.html;
  const body = html.split('<div class="body">')[1] ?? html;
  const first = body.match(/<p>([\s\S]*?)<\/p>/);
  return clip(first ? plain(first[1]) : plain(a.text), max);
}
export const isLibraryKey = (v: string): v is LibraryKey => v in LIBRARY_SECTIONS;

/** About how long an imported article takes to read in the language the reader will see it in. */
export function libraryMinutes(a: LibraryArticle, lang: Lang): number {
  const own = (l: Lang) => {
    const i = a.html.indexOf(`<div class="l-${l}">`);
    return i < 0 ? null : a.html.slice(i).split(/<div class="l-(?:en|es|pt)">/)[1];
  };
  const html = own(lang) ?? own('en') ?? a.html;
  return Math.max(1, Math.round(plain(html).split(/\s+/).filter(Boolean).length / 200));
}

/** Folds a label for matching: no accents (or their HTML entities), lower case. */
const foldLabel = (s: string) =>
  s
    .replace(/&([a-z])(acute|grave|tilde|circ|uml|cedil);/gi, '$1')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
const LABEL_KEYS = new Map(
  Object.entries(CONFIDENCE).flatMap(([key, names]) => Object.values(names).map((n) => [foldLabel(n), key] as const)),
);

/**
 * The imported Marginalia articles carry confidence badges as plain `class="conf"` spans in
 * whichever language. This adds the same `data-conf` key the Markdown badges get, so they share
 * the five colors.
 */
export function tagLegacyBadges(html: string): string {
  // The articles hold all three languages in <div class="l-en|es|pt"> blocks; the hidden
  // "Confidence:" prefix follows the block a badge sits in.
  let lang: Lang = 'en';
  return html.replace(/<div class="l-(en|es|pt)">|<span class="conf">([^<]*)<\/span>/g, (whole, l: string | undefined, label: string) => {
    if (l) {
      lang = l as Lang;
      return whole;
    }
    const key = LABEL_KEYS.get(foldLabel(label));
    return key ? `<span class="conf" data-conf="${key}">${confInnerHtml(label, lang)}</span>` : whole;
  });
}

/**
 * The Reflections were written on a sermon worksheet, and its labels ("Hook & Big Idea",
 * "Apparatus") mean nothing to a reader. These plain names replace them when the article is shown.
 */
const REFLECTION_LABELS: [RegExp, string][] = [
  [/Hook (?:&amp;|&|\+) Big Idea/g, 'The big idea'],
  [/The Tension(?=<\/h2>|\s*$|\s)/g, 'Where it gets personal'],
  [/The Turn (?:&amp;|&|\+) Take-home/g, 'What to take with you'],
  [/<h3>Apparatus<\/h3>/g, '<h3>The working, shown</h3>'],
  [/<dt>Exegetical idea<\/dt>/g, '<dt>The passage in one sentence</dt>'],
  [/Same passage, same worksheet, different job\. /g, 'Three ways into one passage: '],
  [/Mismo pasaje, misma hoja de trabajo, distinto trabajo\. /g, 'Tres maneras de entrar en un pasaje: '],
  [/Mesma passagem, mesma folha de trabalho, trabalho diferente\. /g, 'Três maneiras de entrar numa passagem: '],
];
export function plainReflectionLabels(html: string): string {
  return REFLECTION_LABELS.reduce((s, [re, to]) => s.replace(re, to), html);
}

/** In "Also on this passage", the outsider-friendly sections come first: Provenance, then Roots. */
const XREF_ORDER = ['provenance', 'roots', 'reflections', 'wonder'];
export function orderCrossLinks(html: string): string {
  return html.replace(/(<aside class="xref">[\s\S]*?<ul>)([\s\S]*?)(<\/ul>)/g, (_, open: string, items: string, close: string) => {
    const lis = items.match(/<li>[\s\S]*?<\/li>/g);
    if (!lis) return open + items + close;
    const rank = (li: string) => {
      const sec = li.match(/data-xsec="([a-z]+)"/)?.[1] ?? '';
      const i = XREF_ORDER.indexOf(sec);
      return i < 0 ? XREF_ORDER.length : i;
    };
    const sorted = lis.map((li, i) => ({ li, i })).sort((a, b) => rank(a.li) - rank(b.li) || a.i - b.i).map((x) => x.li);
    return `${open}\n          ${sorted.join('\n          ')}\n          ${close}`;
  });
}

/**
 * The English-only plain text of an imported article, for search and descriptions: its HTML
 * without the Spanish and Portuguese blocks, tags and the common entities. The same steps
 * scripts/import-legacy.mts used when the text was stored beside the HTML in the old library.json.
 */
export function libraryText(html: string): string {
  const enOnly = html.replace(/<(div|span|p) class="l-(es|pt)">[\s\S]*?<\/\1>/g, '').replace(/<p class="xlate">[\s\S]*?<\/p>/g, '');
  const accents: Record<string, string> = { acute: '\u0301', grave: '\u0300', tilde: '\u0303', circ: '\u0302', cedil: '\u0327', uml: '\u0308' };
  return enOnly
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&middot;/g, '·')
    .replace(/&ndash;/g, '–')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&amp;/g, '&')
    .replace(/&([a-z])(acute|grave|tilde|circ|cedil|uml);/gi, (_, c: string, k: string) => (c + accents[k]).normalize('NFC'))
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20000);
}

const LIBRARY = path.join(CONTENT, 'library');

/**
 * One imported article: content/library/<section>/<slug>.html, frontmatter (id, n, order, title,
 * ref, langs) over the article's authored HTML with its .l-en / .l-es / .l-pt blocks (F242).
 */
function readLibraryArticle(section: string, f: string): { order: number; article: LibraryArticle } {
  const file = path.join(LIBRARY, section, f);
  const { data, content } = readContentFile(file, LibraryArticleMeta);
  const html = content.trim();
  return { order: data.order, article: { id: data.id, slug: f.replace(/\.html$/, ''), n: data.n, title: data.title, ref: data.ref, langs: data.langs, html, text: libraryText(html), published: data.published, updated: data.updated } };
}

/** The Library: sections in content/library/sections.json order, articles by their `order`. */
export const getLibrary = cache((): Record<string, LibrarySection> => {
  const sections = parseContent(LibrarySectionsSchema, JSON.parse(readFileSync(path.join(LIBRARY, 'sections.json'), 'utf8')), 'content/library/sections.json');
  const lib: Record<string, LibrarySection> = {};
  for (const { id: key, note } of sections) {
    const dir = path.join(LIBRARY, key);
    const articles = (existsSync(dir) ? readdirSync(dir).filter((f) => /^[a-z0-9-]+\.html$/.test(f)) : [])
      .map((f) => readLibraryArticle(key, f))
      .sort((a, b) => a.order - b.order)
      .map((x) => x.article);
    for (const a of articles) {
      a.html = annotateStanding(orderCrossLinks(tagLegacyBadges(a.html)));
      if (key === 'reflections') {
        a.html = plainReflectionLabels(a.html);
        a.text = plainReflectionLabels(a.text);
      }
    }
    lib[key] = { note, articles };
  }
  return lib;
});

export function getLibraryArticle(section: string, slug: string): LibraryArticle | null {
  return getLibrary()[section]?.articles.find((a) => a.slug === slug) ?? null;
}

// ---------- course ----------

export interface Session {
  n: number;
  unit: 'A' | 'B' | 'C' | 'D';
  unitTitle: string;
  title: string;
  question: string;
  passage: string;
  practice: string;
  /** The full guided practice in content/practices this session's practice comes from, if any. */
  practiceSlug?: string;
  nextStep: string;
  invitation?: string;
  status: 'outline' | 'draft' | 'reviewed' | 'published';
  /** Optional talk or film for the lesson: a file we host, or a film on YouTube. See docs/MEDIA.md. */
  media?: LessonMedia;
  /**
   * Minutes for the whole session: the guide, the passage read slowly, the questions (F53, F61, F103).
   * Set by hand in each session's frontmatter (`minutes:`); the week of practice comes after it.
   * Falls back to a reading estimate plus fifteen minutes when a file has none.
   */
  minutes: number;
  participant: string;
  facilitator: string;
  /** False when the reader asked for another language and this is the English fallback. */
  translated: boolean;
  /** True when this is a translation and its English changed after it was stamped (F240). */
  stale: boolean;
  /** YYYY-MM-DD: when this file (in this language) first went up, and when its meaning last changed. */
  published: string;
  updated: string;
}

/** A file we host: a video or audio talk. */
export interface HostedMedia {
  kind: 'video' | 'audio';
  /** Path under /public (e.g. /media/session-01.mp4) or an absolute https URL. */
  src: string;
  poster?: string;
  /** WebVTT captions; required for video so every talk is accessible. */
  captions?: string;
  /** Length in minutes, shown before play. */
  minutes?: number;
}

/** A film on YouTube, shown behind our own poster until the reader presses play (docs/MEDIA.md). */
export interface YouTubeMedia {
  kind: 'youtube';
  /** The 11 characters after `watch?v=`. */
  id: string;
  /** A picture on this site (/media/...). Without one the lesson's title stands in. */
  poster?: string;
  /** Subtitles on from the start, in the page's language: for a film in another language than the page. */
  subtitles?: boolean;
  minutes?: number;
}

export type LessonMedia = HostedMedia | YouTubeMedia;

/** What the course outline shows beside a lesson: a play mark for any film, headphones for audio. */
export const outlineMedia = (m?: LessonMedia): 'video' | 'audio' | undefined => (m ? (m.kind === 'audio' ? 'audio' : 'video') : undefined);

export const readingMinutes = (md: string) => Math.max(1, Math.round(md.replace(/<[^>]+>|[#>*_`\[\]-]/g, ' ').split(/\s+/).filter(Boolean).length / 200));

function readSession(file: string, translated: boolean): Session {
  const { data, content, stale } = readContentFile(file, SessionMeta);
  const [, participant = '', facilitator = ''] = content.split(/<!-- (?:participant|facilitator) -->/);
  const meta = data as Omit<Session, 'participant' | 'facilitator' | 'translated' | 'stale' | 'minutes' | 'published' | 'updated'>;
  return {
    ...meta,
    title: smartQuotes(String(meta.title ?? '')),
    question: smartQuotes(String(meta.question ?? '')),
    practice: smartQuotes(String(meta.practice ?? '')),
    nextStep: smartQuotes(String(meta.nextStep ?? '')),
    participant: participant.trim(),
    facilitator: facilitator.trim(),
    minutes: Number(data.minutes) > 0 ? Number(data.minutes) : readingMinutes(participant) + 15,
    translated,
    stale,
    published: data.published,
    updated: data.updated,
  };
}

/** Sessions in the reader's language where a translation exists (session-NN.<lang>.md), English otherwise. */
export const getSessions = cache((lang: Lang = 'en'): Session[] => {
  const dir = path.join(CONTENT, 'course');
  return readdirSync(dir)
    .filter((f) => /^session-\d+\.md$/.test(f))
    .map((f) => {
      const localized = path.join(dir, f.replace(/\.md$/, `.${lang}.md`));
      return lang !== 'en' && existsSync(localized) ? readSession(localized, true) : readSession(path.join(dir, f), lang === 'en');
    })
    .sort((a, b) => a.n - b.n);
});

export const getSession = (n: number, lang: Lang = 'en') => getSessions(lang).find((s) => s.n === n) ?? null;

export const UNITS = {
  A: { en: 'The Sources', es: 'Las fuentes', pt: 'As fontes', q: { en: 'What are we reading, and how do we read it?', es: '¿Qué estamos leyendo, y cómo lo leemos?', pt: 'O que estamos lendo, e como lemos?' } },
  B: { en: 'What He Said and Did', es: 'Lo que dijo e hizo', pt: 'O que ele disse e fez', q: { en: 'Who was this person, on his own terms?', es: '¿Quién era esta persona, en sus propios términos?', pt: 'Quem era essa pessoa, nos próprios termos?' } },
  C: { en: 'The Claim', es: 'La afirmación', pt: 'A afirmação', q: { en: 'What are Christians actually asserting?', es: '¿Qué afirman realmente los cristianos?', pt: 'O que os cristãos realmente afirmam?' } },
  D: { en: 'Living It', es: 'Vivirlo', pt: 'Vivendo isso', q: { en: 'If I am in, what does a life look like?', es: 'Si me sumo, ¿cómo se ve una vida así?', pt: 'Se eu entrar, como é essa vida?' } },
} as const;

export function getFacilitatorDoc(name: string, lang: Lang = 'en'): { title: string; html: string; lang: Lang; stale: boolean } | null {
  const localized = path.join(CONTENT, 'course', `${name}.${lang}.md`);
  const f = lang !== 'en' && existsSync(localized) ? localized : path.join(CONTENT, 'course', `${name}.md`);
  if (!existsSync(f)) return null;
  const { data, content, stale } = readContentFile(f, CourseDocMeta);
  const used = f === localized ? lang : 'en';
  return { title: String(data.title ?? name), html: renderMarkdown(content, used), lang: used, stale };
}

// ---------- hard questions ----------

export interface Standing {
  label: string;
  claim: string;
}
export interface Question {
  slug: string;
  order: number;
  theme: string;
  title: string;
  short: string;
  body: string;
  standing: Standing[];
  reading: string[];
  /** The works in `reading`, as content/bibliography.json records them (for the Article's citations). */
  works: BibEntry[];
  related: { href: string; label: string }[];
  /** Course sessions where this question comes up. Empty only with `sessionsOptOut`. */
  sessions: number[];
  /** Why a question deliberately maps to no session (checked by tests/cross-links.test.ts). */
  sessionsOptOut?: string;
  lang: Lang;
  translated: boolean;
  /** True when this is a translation and its English changed after it was stamped (F240). */
  stale: boolean;
  /** YYYY-MM-DD: when this file (in this language) first went up, and when its meaning last changed. */
  published: string;
  updated: string;
}

function readQuestion(file: string, slug: string, lang: Lang, translated: boolean): Question {
  const { data, content, stale } = readContentFile(file, QuestionMeta);
  return {
    slug,
    order: Number(data.order ?? 99),
    theme: String(data.theme ?? ''),
    title: smartQuotes(String(data.title)),
    short: smartQuotes(String(data.short ?? '')),
    body: content.trim(),
    standing: (data.standing ?? []) as Standing[],
    reading: citeLines(data.reading, lang),
    works: citedWorks(data.reading),
    related: (data.related ?? []) as { href: string; label: string }[],
    sessions: (data.sessions ?? []) as number[],
    sessionsOptOut: data.sessionsOptOut ? String(data.sessionsOptOut) : undefined,
    lang,
    translated,
    stale,
    published: data.published,
    updated: data.updated,
  };
}

/** Questions in the reader's language where a translation exists, English otherwise. */
export const getQuestions = cache((lang: Lang = 'en'): Question[] => {
  const dir = path.join(CONTENT, 'questions');
  return readdirSync(dir)
    .filter((f) => /^[a-z0-9-]+\.md$/.test(f))
    .map((f) => {
      const slug = f.replace(/\.md$/, '');
      const localized = path.join(dir, `${slug}.${lang}.md`);
      return lang !== 'en' && existsSync(localized)
        ? readQuestion(localized, slug, lang, true)
        : readQuestion(path.join(dir, f), slug, 'en', lang === 'en');
    })
    .sort((a, b) => a.order - b.order);
});

export const getQuestion = (slug: string, lang: Lang = 'en') => getQuestions(lang).find((q) => q.slug === slug) ?? null;

/** The inverse of `sessions:`: the Hard Questions a session raises, in question order. */
export const questionsForSession = (n: number, lang: Lang = 'en') => getQuestions(lang).filter((q) => q.sessions.includes(n));

// ---------- about ----------

/**
 * About pages. Marginalia's Colophon was imported into content/library/colophon/; a Markdown file in
 * content/about/<slug>.md replaces the imported page of the same slug (or adds a new one).
 * That's how the Colophon was rewritten for Encounter without touching the import.
 */
export interface AboutPage {
  slug: string;
  n: string;
  title: Localized;
  ref: string;
  html?: string; // imported legacy page
  md?: { eyebrow: string; lede: string; body: string; revised: string };
  /** Languages this page is written in. The imported pages carry their own switcher. */
  langs?: Lang[];
}

type AboutMd = NonNullable<AboutPage['md']>;
const readAboutMd = (file: string) => {
  const { data, content, stale } = readContentFile(file, AboutMeta);
  return { data, stale, md: { eyebrow: String(data.eyebrow ?? ''), lede: String(data.lede ?? ''), body: content.trim(), revised: String(data.revised ?? '') } as AboutMd };
};

/** An About page's Markdown in the reader's language (<slug>.<lang>.md), English otherwise. */
export function getAboutMd(slug: string, lang: Lang): { title: string; md: AboutMd; lang: Lang; stale: boolean } | null {
  const dir = path.join(CONTENT, 'about');
  const localized = path.join(dir, `${slug}.${lang}.md`);
  const f = lang !== 'en' && existsSync(localized) ? localized : path.join(dir, `${slug}.md`);
  if (!existsSync(f)) return null;
  const { data, md, stale } = readAboutMd(f);
  return { title: String(data.title), md, lang: f === localized ? lang : 'en', stale };
}

export const getAboutPages = cache((): AboutPage[] => {
  const dir = path.join(CONTENT, 'about');
  const overrides = new Map<string, AboutPage>();
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => /^[a-z-]+\.md$/.test(x))) {
      const { data, md } = readAboutMd(path.join(dir, f));
      const slug = f.replace(/\.md$/, '');
      // Content, not UI copy: a translation's title exists only once its file does.
      const title: Localized = { en: String(data.title) };
      const langs: Lang[] = ['en'];
      for (const l of ['es', 'pt'] as const) {
        const tf = path.join(dir, `${slug}.${l}.md`);
        if (existsSync(tf)) {
          title[l] = String(readAboutMd(tf).data.title);
          langs.push(l);
        }
      }
      overrides.set(slug, { slug, n: String(data.n ?? ''), title, ref: String(data.ref ?? ''), md, langs });
    }
  }
  const legacy: AboutPage[] = getLibrary().colophon.articles.map((a) => overrides.get(a.slug) ?? { slug: a.slug, n: a.n, title: a.title, ref: a.ref, html: a.html });
  const extra = [...overrides.values()].filter((o) => !legacy.some((l) => l.slug === o.slug));
  return [...legacy, ...extra].sort((a, b) => a.n.localeCompare(b.n));
});
