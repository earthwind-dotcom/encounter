import 'server-only';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import matter from 'gray-matter';
import { Marked } from 'marked';
import { CONFIDENCE, isConfidence, type Lang } from './i18n';

/**
 * Everything the app publishes lives in /content and is read at build or request time:
 *   - library.json        46 articles imported from Marginalia (scripts/import-legacy.mts)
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
    return `<span class="conf"${isConfidence(key) ? ` data-conf="${key}"` : ''}>${label}</span>${tail ? `<span class="conf-note">${tail}</span>` : ''}`;
  });
}

export const renderMarkdown = (md: string, lang: Lang = 'en') => marked.parse(withBadges(md, lang)) as string;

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
}
export interface LibrarySection {
  note: Localized;
  articles: LibraryArticle[];
}

export const LIBRARY_SECTIONS = {
  reflections: { name: 'Reflections', blurb: { en: 'Sermons, printed with the research they rest on.', es: 'Sermones, publicados con la investigación en la que se apoyan.', pt: 'Sermões, publicados com a pesquisa em que se apoiam.' } },
  roots: { name: 'Roots', blurb: { en: 'Word studies: what the original words actually carried.', es: 'Estudios de palabras: lo que de verdad cargaban las palabras originales.', pt: 'Estudos de palavras: o que as palavras originais realmente carregavam.' } },
  provenance: { name: 'Provenance', blurb: { en: 'Where the texts came from, and how they reached us.', es: 'De dónde vienen los textos y cómo nos llegaron.', pt: 'De onde vieram os textos e como chegaram até nós.' } },
} as const;
export type LibraryKey = keyof typeof LIBRARY_SECTIONS;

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
  return html.replace(/<span class="conf">([^<]*)<\/span>/g, (whole, label: string) => {
    const key = LABEL_KEYS.get(foldLabel(label));
    return key ? `<span class="conf" data-conf="${key}">${label}</span>` : whole;
  });
}

export const getLibrary = cache((): Record<string, LibrarySection> => {
  const lib: Record<string, LibrarySection> = JSON.parse(readFileSync(path.join(CONTENT, 'library.json'), 'utf8'));
  for (const section of Object.values(lib)) for (const a of section.articles) a.html = tagLegacyBadges(a.html);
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
  nextStep: string;
  invitation?: string;
  status: 'outline' | 'draft' | 'reviewed' | 'published';
  /** Optional talk for the lesson (video or audio), self-hosted, with captions. See src/components/lms/README.md. */
  media?: LessonMedia;
  /** Estimated minutes to read the participant guide (about 200 words a minute). */
  minutes: number;
  participant: string;
  facilitator: string;
  /** False when the reader asked for another language and this is the English fallback. */
  translated: boolean;
}

export interface LessonMedia {
  kind: 'video' | 'audio';
  /** Path under /public (e.g. /media/session-01.mp4) or an absolute https URL. */
  src: string;
  poster?: string;
  /** WebVTT captions; required for video so every talk is accessible. */
  captions?: string;
  /** Length in minutes, shown before play. */
  minutes?: number;
}

export const readingMinutes = (md: string) => Math.max(1, Math.round(md.replace(/<[^>]+>|[#>*_`\[\]-]/g, ' ').split(/\s+/).filter(Boolean).length / 200));

function readSession(file: string, translated: boolean): Session {
  const { data, content } = matter(readFileSync(file, 'utf8'));
  const [, participant = '', facilitator = ''] = content.split(/<!-- (?:participant|facilitator) -->/);
  return {
    ...(data as Omit<Session, 'participant' | 'facilitator' | 'translated' | 'minutes'>),
    participant: participant.trim(),
    facilitator: facilitator.trim(),
    minutes: readingMinutes(participant),
    translated,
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

export function getFacilitatorDoc(name: string, lang: Lang = 'en'): { title: string; html: string; lang: Lang } | null {
  const localized = path.join(CONTENT, 'course', `${name}.${lang}.md`);
  const f = lang !== 'en' && existsSync(localized) ? localized : path.join(CONTENT, 'course', `${name}.md`);
  if (!existsSync(f)) return null;
  const { data, content } = matter(readFileSync(f, 'utf8'));
  const used = f === localized ? lang : 'en';
  return { title: String(data.title ?? name), html: renderMarkdown(content, used), lang: used };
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
  related: { href: string; label: string }[];
  sessions: number[];
  lang: Lang;
  translated: boolean;
  reviewed: boolean;
}

function readQuestion(file: string, slug: string, lang: Lang, translated: boolean): Question {
  const { data, content } = matter(readFileSync(file, 'utf8'));
  return {
    slug,
    order: Number(data.order ?? 99),
    theme: String(data.theme ?? ''),
    title: String(data.title),
    short: String(data.short ?? ''),
    body: content.trim(),
    standing: (data.standing ?? []) as Standing[],
    reading: (data.reading ?? []) as string[],
    related: (data.related ?? []) as { href: string; label: string }[],
    sessions: (data.sessions ?? []) as number[],
    lang,
    translated,
    reviewed: Boolean(data.reviewed),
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

// ---------- about ----------

/**
 * About pages. Marginalia's Colophon was imported into library.json; a Markdown file in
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
  const { data, content } = matter(readFileSync(file, 'utf8'));
  return { data, md: { eyebrow: String(data.eyebrow ?? ''), lede: String(data.lede ?? ''), body: content.trim(), revised: String(data.revised ?? '') } as AboutMd };
};

/** An About page's Markdown in the reader's language (<slug>.<lang>.md), English otherwise. */
export function getAboutMd(slug: string, lang: Lang): { title: string; md: AboutMd; lang: Lang } | null {
  const dir = path.join(CONTENT, 'about');
  const localized = path.join(dir, `${slug}.${lang}.md`);
  const f = lang !== 'en' && existsSync(localized) ? localized : path.join(dir, `${slug}.md`);
  if (!existsSync(f)) return null;
  const { data, md } = readAboutMd(f);
  return { title: String(data.title), md, lang: f === localized ? lang : 'en' };
}

export const getAboutPages = cache((): AboutPage[] => {
  const dir = path.join(CONTENT, 'about');
  const overrides = new Map<string, AboutPage>();
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => /^[a-z-]+\.md$/.test(x))) {
      const { data, md } = readAboutMd(path.join(dir, f));
      const slug = f.replace(/\.md$/, '');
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
