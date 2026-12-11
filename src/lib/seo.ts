import type { Metadata } from 'next';
import { LANGS, type Lang } from './i18n';
import { isLocalizable, languageAlternates, lhref } from './lang-url';
import { siteUrl } from './site';

/**
 * Search and share metadata, from one place. Pages pass their path and the reader's language;
 * this returns the canonical URL, og:url, og:locale and the share card in that language, so every tracked or shared variant
 * (?utm_…, Instagram's ?igsh=…) folds into one address, and a Spanish or Portuguese page says so.
 *
 * Pure, with no server imports, so tests can call it directly.
 */
export const OG_LOCALE: Record<Lang, string> = { en: 'en_US', es: 'es_MX', pt: 'pt_BR' };

export const SITE_NAME = 'Encounter';

/** The home page's title: something a person could actually search for. */
export const HOME_TITLE: Record<Lang, string> = {
  en: 'Encounter: an honest look at Jesus and the Bible',
  es: 'Encounter: una mirada honesta a Jesús y la Biblia',
  pt: 'Encounter: um olhar honesto para Jesus e a Bíblia',
};

export const SITE_DESCRIPTION: Record<Lang, string> = {
  en: 'An honest, research-grounded look at Jesus and the Bible, in plain language. Hard questions welcome. A real invitation, and real freedom to say no.',
  es: 'Una mirada honesta y basada en investigación a Jesús y la Biblia, en palabras sencillas. Las preguntas difíciles son bienvenidas. Una invitación real, y libertad real para decir que no.',
  pt: 'Um olhar honesto e baseado em pesquisa para Jesus e a Bíblia, em palavras simples. Perguntas difíceis são bem-vindas. Um convite real, e liberdade real para dizer não.',
};

/**
 * Pages with a card of their own (the rest share the home card). Mirrors the routes in
 * src/lib/og-cards.ts.
 */
const OWN_CARD = [/^\/course\/\d+$/, /^\/study\/\d+$/, /^\/questions\/[a-z0-9-]+$/, /^\/practices\/[a-z0-9-]+$/];

/**
 * The share card for a page, in a language (F229): /og/es/course/3 for the Spanish session 3,
 * /og/pt/home for any Portuguese page without a card of its own. The language is in the address
 * because crawlers and link previews send no cookies.
 */
export function shareCardPath(lang: Lang, path: string): string {
  const p = path.split(/[?#]/)[0].replace(/\/+$/, '');
  return `/og/${lang}/${OWN_CARD.some((re) => re.test(p)) ? p.slice(1) : 'home'}`;
}

/** og:image for a page, sized and typed so unfurlers needn't fetch it to lay out the preview. */
export function shareImage(lang: Lang, path: string, alt: string) {
  return { url: shareCardPath(lang, path), width: 1200, height: 630, type: 'image/jpeg', alt };
}

/** The absolute URL of a path on this site: the canonical form, no query, no trailing slash. */
export function canonicalUrl(path: string): string {
  const p = path.split(/[?#]/)[0].replace(/\/+$/, '');
  return `${siteUrl()}${p === '' ? '/' : p}`;
}

export interface SeoOptions {
  title?: string;
  description?: string;
  type?: 'website' | 'article';
  /** True for a signed-out view of a page that needs an account: keep it out of the index, follow its links. */
  gated?: boolean;
  /**
   * The languages this page's text is actually written in (English always). Default: all three,
   * for pages whose words are all interface copy. A content page passes editionsOf(...), so
   * hreflang lists only real translations and an English fallback points its canonical at English.
   */
  editions?: readonly Lang[];
}

/** The editions of a content page: English, plus every language whose text is translated. */
export const editionsOf = (isTranslated: (l: Lang) => boolean | undefined): Lang[] => LANGS.filter((l) => l === 'en' || !!isTranslated(l));

/**
 * The metadata every page shares. Spread it into a generateMetadata result, after title and
 * description. It replaces the layout's openGraph object (Next merges metadata one level deep),
 * so it carries siteName and type as well.
 */
export function seo(path: string, lang: Lang, o: SeoOptions = {}): Metadata {
  const local = isLocalizable(path);
  const editions = o.editions ?? LANGS;
  // This page's own address (og:url, what a share carries), and the one search should index: the
  // same, unless the text here is an English fallback, which defers to the English page.
  const url = canonicalUrl(local ? lhref(lang, path) : path);
  const canonical = local && editions.includes(lang) ? url : canonicalUrl(path);
  const image = shareImage(lang, path, o.title ?? HOME_TITLE[lang]);
  const languages = local ? Object.fromEntries(Object.entries(languageAlternates(path, editions)).map(([k, v]) => [k, canonicalUrl(v)])) : undefined;
  return {
    alternates: { canonical, ...(languages ? { languages } : {}) },
    openGraph: {
      siteName: SITE_NAME,
      type: o.type ?? 'website',
      url,
      locale: OG_LOCALE[lang],
      alternateLocale: LANGS.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
      ...(o.title ? { title: o.title } : {}),
      ...(o.description ? { description: o.description } : {}),
      images: [image],
    },
    twitter: { card: 'summary_large_image', images: [image] },
    ...(o.gated ? { robots: { index: false, follow: true } } : {}),
  };
}

// ---------- structured data (JSON-LD, F197) ----------
//
// One `<script type="application/ld+json">` per page (src/components/json-ld.tsx), built here so
// tests/structured-data.test.ts can check every shape. Honest by rule: no ratings, no reviews
// nobody wrote, no FAQPage (Google limits FAQ results to government and health sites, and a Hard
// Question is one long answer, not a list of FAQs). The ids below tie the pieces together, so a
// question's author is the same Person the home page describes.

export type JsonLd = Record<string, unknown>;

/** The page's language as schema.org wants it (a BCP 47 tag). */
export const LD_LANG: Record<Lang, string> = { en: 'en', es: 'es-MX', pt: 'pt-BR' };

export const AUTHOR_NAME = 'Irwin Ortega';

const id = (path: string, frag: string) => `${canonicalUrl(path)}#${frag}`;
/** A page's URL in the language it is written in (/es/... for Spanish): JSON-LD names that edition. */
const at = (lang: Lang, path: string) => canonicalUrl(lhref(lang, path));
const idAt = (lang: Lang, path: string, frag: string) => `${at(lang, path)}#${frag}`;
export const ORG_ID = () => id('/', 'organization');
export const AUTHOR_ID = () => id('/about/what', 'irwin');
export const WEBSITE_ID = () => id('/', 'website');

/** Encounter itself: the publisher of every page. */
export function organizationLd(): JsonLd {
  return {
    '@type': 'Organization',
    '@id': ORG_ID(),
    name: SITE_NAME,
    url: canonicalUrl('/'),
    logo: canonicalUrl('/icon.svg'),
    founder: { '@id': AUTHOR_ID() },
  };
}

/** The person who writes and keeps the pages (src/components/author-note.tsx). */
export function authorLd(): JsonLd {
  return {
    '@type': 'Person',
    '@id': AUTHOR_ID(),
    name: AUTHOR_NAME,
    url: canonicalUrl('/about/what'),
    image: canonicalUrl('/photos/irwin.jpg'),
  };
}

/** The site, with the search box (/search?q=). */
export function websiteLd(lang: Lang): JsonLd {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID(),
    name: SITE_NAME,
    url: canonicalUrl('/'),
    description: SITE_DESCRIPTION[lang],
    inLanguage: LD_LANG[lang],
    publisher: { '@id': ORG_ID() },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${canonicalUrl('/search')}?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export interface Crumb { name: string; path: string }

/** Home › section › page. Positions count from 1; every item is an absolute URL. */
export function breadcrumbLd(crumbs: Crumb[], lang: Lang = 'en'): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: at(lang, c.path) })),
  };
}

/** Minutes as an ISO 8601 duration ("PT1H30M"). */
export function isoMinutes(min: number): string {
  const m = Math.max(1, Math.round(min));
  const h = Math.floor(m / 60);
  return `PT${h ? `${h}H` : ''}${m % 60 ? `${m % 60}M` : ''}`;
}

export interface CourseLdInput {
  path: string;
  name: string;
  description: string;
  lang: Lang;
  /** The sessions or lessons, in order. */
  parts: { name: string; path: string; minutes: number }[];
}

/**
 * A course (/course, /study): free, online, self-paced, provided by Encounter. The syllabus lists
 * every part; the workload is the sum of the parts' own minutes, nothing invented.
 */
export function courseLd(c: CourseLdInput): JsonLd {
  const total = c.parts.reduce((s, p) => s + p.minutes, 0);
  return {
    '@type': 'Course',
    '@id': idAt(c.lang, c.path, 'course'),
    name: c.name,
    description: c.description,
    url: at(c.lang, c.path),
    inLanguage: LD_LANG[c.lang],
    isAccessibleForFree: true,
    provider: { '@type': 'Organization', '@id': ORG_ID(), name: SITE_NAME, url: canonicalUrl('/') },
    author: { '@id': AUTHOR_ID() },
    offers: { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'USD' },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'Online',
      courseWorkload: isoMinutes(total),
      inLanguage: LD_LANG[c.lang],
    },
    syllabusSections: c.parts.map((p) => ({ '@type': 'Syllabus', name: p.name, url: at(c.lang, p.path), timeRequired: isoMinutes(p.minutes) })),
  };
}

export interface ResourceLdInput {
  path: string;
  name: string;
  description: string;
  /** The language the text is actually in (an English fallback says en). */
  lang: Lang;
  minutes: number;
  position: number;
  course: { name: string; path: string };
  /** False for a page a signed-out reader sees as a teaser. */
  free: boolean;
  /** The text's own dates (YYYY-MM-DD, from its frontmatter). */
  published?: string;
  updated?: string;
}

/** datePublished and dateModified, only when the content file records them (F201). */
export const datesLd = (published?: string, updated?: string): JsonLd => ({
  ...(published ? { datePublished: published } : {}),
  ...(updated ? { dateModified: updated } : {}),
});

/** A session or a lesson: one part of a course. */
export function learningResourceLd(r: ResourceLdInput): JsonLd {
  return {
    '@type': 'LearningResource',
    '@id': idAt(r.lang, r.path, 'resource'),
    name: r.name,
    description: r.description,
    url: at(r.lang, r.path),
    inLanguage: LD_LANG[r.lang],
    learningResourceType: 'Lesson',
    ...datesLd(r.published, r.updated),
    timeRequired: isoMinutes(r.minutes),
    position: r.position,
    isAccessibleForFree: true,
    ...(r.free ? {} : { conditionsOfAccess: 'A free account' }),
    isPartOf: { '@type': 'Course', '@id': idAt(r.lang, r.course.path, 'course'), name: r.course.name, url: at(r.lang, r.course.path) },
    author: { '@id': AUTHOR_ID() },
    publisher: { '@id': ORG_ID() },
  };
}

/** A work the page cites, from content/bibliography.json. Only what the entry records. */
export interface Citation {
  title: string;
  author?: string;
  year?: string;
  publisher?: string;
  type?: string;
  journal?: string;
}

function citationLd(c: Citation): JsonLd {
  const type = c.type === 'article' ? 'ScholarlyArticle' : c.type === 'book' || !c.type ? 'Book' : 'CreativeWork';
  return {
    '@type': type,
    name: c.title,
    ...(c.author ? { author: { '@type': 'Person', name: c.author } } : {}),
    ...(c.year ? { datePublished: c.year } : {}),
    ...(c.publisher ? { publisher: { '@type': 'Organization', name: c.publisher } } : {}),
    ...(c.journal ? { isPartOf: { '@type': 'Periodical', name: c.journal } } : {}),
  };
}

export interface ReviewLdInput { name: string; date: string }

export interface ArticleLdInput {
  path: string;
  headline: string;
  description: string;
  lang: Lang;
  citations: Citation[];
  /** The hub this page belongs to. */
  hub: { name: string; path: string };
  /** People in content/reviewers.json who checked the page. Empty until someone has: then nothing is claimed. */
  reviews: ReviewLdInput[];
  /** The share card, absolute or site path. */
  image?: string;
  /** The text's own dates (YYYY-MM-DD, from its frontmatter). */
  published?: string;
  updated?: string;
}

/**
 * A Hard Question: an Article by its author, citing the works in its reading list. The page is
 * the WebPage that carries it; `reviewedBy` and `lastReviewed` appear only when the review ledger
 * names someone.
 */
export function articleLd(a: ArticleLdInput): JsonLd[] {
  const page: JsonLd = {
    '@type': 'WebPage',
    '@id': at(a.lang, a.path),
    url: at(a.lang, a.path),
    name: a.headline,
    inLanguage: LD_LANG[a.lang],
    isPartOf: { '@id': WEBSITE_ID() },
    ...datesLd(undefined, a.updated),
    ...(a.reviews.length
      ? {
          reviewedBy: a.reviews.map((r) => ({ '@type': 'Person', name: r.name })),
          lastReviewed: [...a.reviews].sort((x, y) => y.date.localeCompare(x.date))[0].date,
        }
      : {}),
  };
  const article: JsonLd = {
    '@type': 'Article',
    '@id': idAt(a.lang, a.path, 'article'),
    headline: a.headline.length > 110 ? `${a.headline.slice(0, 109)}…` : a.headline,
    description: a.description,
    inLanguage: LD_LANG[a.lang],
    ...datesLd(a.published, a.updated),
    mainEntityOfPage: { '@id': at(a.lang, a.path) },
    author: { '@type': 'Person', '@id': AUTHOR_ID(), name: AUTHOR_NAME, url: canonicalUrl('/about/what') },
    publisher: { '@type': 'Organization', '@id': ORG_ID(), name: SITE_NAME, logo: { '@type': 'ImageObject', url: canonicalUrl('/icon.svg') } },
    isPartOf: { '@type': 'CollectionPage', '@id': at(a.lang, a.hub.path), name: a.hub.name },
    ...(a.image ? { image: a.image.startsWith('http') ? a.image : canonicalUrl(a.image) } : {}),
    ...(a.citations.length ? { citation: a.citations.map(citationLd) } : {}),
  };
  return [page, article];
}

export interface CollectionLdInput {
  path: string;
  name: string;
  description: string;
  lang: Lang;
  items: { name: string; path: string }[];
}

/** A hub page (/questions): the collection and the list of what is in it. */
export function collectionLd(c: CollectionLdInput): JsonLd {
  return {
    '@type': 'CollectionPage',
    '@id': at(c.lang, c.path),
    url: at(c.lang, c.path),
    name: c.name,
    description: c.description,
    inLanguage: LD_LANG[c.lang],
    isPartOf: { '@id': WEBSITE_ID() },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: c.items.length,
      itemListElement: c.items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: at(c.lang, x.path) })),
    },
  };
}

/** The pieces as one document, the way a page prints it. */
export function ldGraph(...nodes: (JsonLd | JsonLd[])[]): JsonLd {
  return { '@context': 'https://schema.org', '@graph': nodes.flat() };
}

/**
 * JSON for a script tag. `<` becomes \u003c so no string in the content can close the tag
 * (node_modules/next/dist/docs/01-app/02-guides/json-ld.md); the JSON itself is unchanged.
 */
export function serializeLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
