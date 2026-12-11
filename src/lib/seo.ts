import type { Metadata } from 'next';
import { LANGS, type Lang } from './i18n';
import { siteUrl } from './site';

/**
 * Search and share metadata, from one place. Pages pass their path and the reader's language;
 * this returns the canonical URL, og:url and og:locale, so every tracked or shared variant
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
}

/**
 * The metadata every page shares. Spread it into a generateMetadata result, after title and
 * description. It replaces the layout's openGraph object (Next merges metadata one level deep),
 * so it carries siteName and type as well.
 */
export function seo(path: string, lang: Lang, o: SeoOptions = {}): Metadata {
  const url = canonicalUrl(path);
  return {
    alternates: { canonical: url },
    openGraph: {
      siteName: SITE_NAME,
      type: o.type ?? 'website',
      url,
      locale: OG_LOCALE[lang],
      alternateLocale: LANGS.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
      ...(o.title ? { title: o.title } : {}),
      ...(o.description ? { description: o.description } : {}),
    },
    ...(o.gated ? { robots: { index: false, follow: true } } : {}),
  };
}
