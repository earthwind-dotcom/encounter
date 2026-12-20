import { isOffered, LANGS, OFFERED_LANGS, type Lang } from './i18n';

/**
 * Language in the address (F195, F90, F85, F72, F229). English pages keep their bare addresses
 * (/questions/suffering); the Spanish and Portuguese editions of the same public page live under
 * /es and /pt (/es/questions/suffering). The app has one set of routes: src/proxy.ts strips the
 * prefix, rewrites to the bare route and passes the language in LANG_HEADER, which getLang()
 * reads before the cookie. Private pages (/you, /account, /talk, /facilitate, /follow, sign-in)
 * have no prefixed twin and keep reading the cookie.
 *
 * Pure, with no server imports: the proxy, client components, pages and tests all share it.
 */

/** Set by the proxy only (it drops any copy the browser sends): the language the URL asked for. */
export const LANG_HEADER = 'x-encounter-lang';

/** The languages that carry a prefix. English is the bare address and the x-default. */
export const PREFIXED_LANGS = LANGS.filter((l) => l !== 'en') as Exclude<Lang, 'en'>[];

const pathOnly = (href: string) => {
  const p = href.split(/[?#]/)[0].replace(/\/+$/, '');
  return p === '' ? '/' : p;
};

/**
 * Public content that has an edition per language. Member tools (the notebook, word study, the
 * "complete" pages) and everything signed-in stay on one address.
 */
const LOCAL_EXACT = new Set(['/', '/questions', '/course', '/study', '/study/families', '/library', '/practices', '/about', '/privacy', '/safeguarding', '/search']);
const LOCAL_PATTERNS = [
  /^\/questions\/[^/]+$/,
  /^\/course\/\d+$/,
  /^\/course\/pathway\/offer$/,
  /^\/study\/\d+$/,
  /^\/study\/(law|story|parable|poetry|prophecy|letter)$/,
  /^\/study\/families\/[^/]+$/,
  /^\/library\/[^/]+(\/[^/]+)?$/,
  /^\/practices\/[^/]+$/,
  /^\/about\/[^/]+$/,
];

/** True when the path (bare, no prefix) is a public page with a Spanish and a Portuguese address. */
export function isLocalizable(href: string): boolean {
  const p = pathOnly(href);
  return LOCAL_EXACT.has(p) || LOCAL_PATTERNS.some((re) => re.test(p));
}

/**
 * Split a request path into its language and the bare route. Only /es and /pt count as prefixes;
 * `prefixed` says whether the URL carried one.
 */
export function splitLang(pathname: string): { lang: Lang; path: string; prefixed: boolean } {
  const m = /^\/(es|pt)(\/.*)?$/.exec(pathname);
  if (!m) return { lang: 'en', path: pathname, prefixed: false };
  return { lang: m[1] as Lang, path: m[2] || '/', prefixed: true };
}

/**
 * The address of a page in a language: `/es/questions/x` for Spanish, the bare path for English
 * and for anything that has no per-language address (private pages, APIs, files, other sites).
 * Keeps the query and the hash. Safe to apply to every internal href.
 */
export function lhref(lang: Lang, href: string): string {
  if (lang === 'en' || !href.startsWith('/') || href.startsWith('//')) return href;
  const { path, prefixed } = splitLang(pathOnly(href));
  if (prefixed) return href; // already carries a language
  const p = pathOnly(href);
  if (!isLocalizable(p)) return href;
  const rest = href.slice(href.split(/[?#]/)[0].length);
  return `/${lang}${path === '/' ? '' : path}${rest}`;
}

/** The same page in another language: what the language switch navigates to. */
export function twinHref(current: string, to: Lang): string {
  const qIndex = current.search(/[?#]/);
  const pathname = qIndex < 0 ? current : current.slice(0, qIndex);
  const rest = qIndex < 0 ? '' : current.slice(qIndex);
  const { path } = splitLang(pathname);
  if (!isLocalizable(path)) return current;
  return lhref(to, `${path}${rest}`);
}

/** The bare route a path serves (the prefix dropped), for the proxy and the authz checks. */
export const barePath = (pathname: string) => splitLang(pathname).path;

/**
 * The bare route from what usePathname() reports, which may be the public address (/es/x) or the
 * internal one the proxy rewrote to (/en/x, /es/signed-in/x: src/lib/public-cache.ts), depending
 * on whether the page was prerendered. Either way: /x.
 */
export function routeBarePath(pathname: string): string {
  const m = /^\/(?:en|es|pt)(\/.*)?$/.exec(pathname);
  let p = m ? m[1] || '/' : pathname;
  if (p === '/signed-in' || p.startsWith('/signed-in/')) p = p.slice('/signed-in'.length) || '/';
  return p;
}

/**
 * Crawlers and link-preview fetchers: never redirected by the reader's language preference, so
 * the bare address is always English for them and hreflang does the rest.
 */
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|discord|skype|embedly|quora|pinterest|vkshare|preview|lighthouse|curl|wget|python|node-fetch|go-http|java\//i;
export const isBot = (ua: string | null) => !ua || BOT.test(ua);

/**
 * The language a reader's own browser asks for: the cookie (their explicit choice), else the first
 * of our languages in Accept-Language. null when that is English or there is no preference.
 */
export function preferredPrefix(cookie: string | undefined, acceptLanguage: string | null): Exclude<Lang, 'en'> | null {
  let lang: Lang = 'en';
  if (isOffered(cookie)) lang = cookie;
  else {
    for (const part of (acceptLanguage ?? '').split(',')) {
      const code = part.trim().slice(0, 2).toLowerCase();
      if (isOffered(code)) {
        lang = code;
        break;
      }
    }
  }
  return lang === 'en' ? null : lang;
}

/**
 * hreflang alternates for a localizable page: every language that has its own edition, plus
 * x-default (the English bare address). `langs` lists the editions that exist: a page whose text
 * is untranslated in a language is left out there, and that fallback page points its canonical at
 * the English.
 */
export function languageAlternates(path: string, langs: readonly Lang[] = OFFERED_LANGS): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of langs.filter((x) => OFFERED_LANGS.includes(x))) out[HREFLANG[l]] = lhref(l, path);
  out['x-default'] = path;
  return out;
}

/** hreflang values: Mexican Spanish and Brazilian Portuguese, the editions we write. */
export const HREFLANG: Record<Lang, string> = { en: 'en', es: 'es-MX', pt: 'pt-BR' };

/** Every internal link in a piece of rendered HTML, pointed at the same language's edition. */
export function localizeLinks(lang: Lang, html: string): string {
  if (lang === 'en') return html;
  return html.replace(/(<a\b[^>]*?\shref=)(["'])(\/[^"']*)\2/g, (_, a: string, q: string, href: string) => `${a}${q}${lhref(lang, href)}${q}`);
}
