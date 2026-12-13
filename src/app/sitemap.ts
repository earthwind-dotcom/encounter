import type { MetadataRoute } from 'next';
import { getLibrary, getQuestion, getQuestions, getSession, LIBRARY_SECTIONS } from '@/lib/content';
import { getPractice, getPractices } from '@/lib/practices';
import { getFirstWeeks, getFollowPiece } from '@/lib/follow';
import { getFamilies, getFamily } from '@/lib/word-families';
import { getLesson } from '@/lib/study';
import { OFFERED_LANGS, type Lang } from '@/lib/i18n';
import { HREFLANG, isLocalizable, lhref } from '@/lib/lang-url';

const BASE = process.env.SITE_URL ?? (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : 'http://localhost:3000');

/** The public front door only, each localizable page in every language it is written in (see `src/lib/access.ts`): every answer, the first session and lesson, the Library index. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lib = getLibrary();
  const paths = [
    '/', '/questions', '/course', '/course/1', '/study', '/study/1', '/study/law', '/study/story', '/study/parable', '/study/poetry', '/study/prophecy', '/study/letter', '/library', '/talk', '/privacy', '/safeguarding', '/course/pathway/offer',
    '/follow', '/follow/rhythm', '/follow/threshold',
    ...getFirstWeeks('en').map((p) => `/follow/first-weeks/${p.slug}`),
    '/practices',
    ...getPractices('en').map((p) => `/practices/${p.slug}`),
    '/study/families',
    ...getFamilies('en').map((f) => `/study/families/${f.slug}`),
    ...getQuestions('en').map((q) => `/questions/${q.slug}`),
    ...Object.keys(LIBRARY_SECTIONS).map((k) => `/library/${k}`),
    ...lib.colophon.articles.map((a) => `/about/${a.slug}`),
  ];
  return paths.flatMap((p) => {
    if (!isLocalizable(p)) return [{ url: `${BASE}${p}`, ...lastModified(p, 'en') }];
    // Each edition gets its own entry, and every entry lists all of them (hreflang in the sitemap).
    const langs = editions(p);
    const languages = Object.fromEntries([...langs.map((l) => [HREFLANG[l], `${BASE}${lhref(l, p)}`]), ['x-default', `${BASE}${p}`]]);
    return langs.map((l) => ({ url: `${BASE}${lhref(l, p)}`, ...lastModified(p, l), alternates: { languages } }));
  });
}

/** The languages a page is really written in: a content page's untranslated editions are left out. */
function editions(path: string): Lang[] {
  const has = (f: (l: Lang) => { translated: boolean } | null) => OFFERED_LANGS.filter((l) => l === 'en' || !!f(l)?.translated);
  let m: RegExpExecArray | null;
  if ((m = /^\/questions\/([^/]+)$/.exec(path))) return has((l) => getQuestion(m![1], l));
  if ((m = /^\/practices\/([^/]+)$/.exec(path))) return has((l) => getPractice(m![1], l));
  if ((m = /^\/study\/families\/([^/]+)$/.exec(path))) return has((l) => getFamily(m![1], l));
  if ((m = /^\/course\/(\d+)$/.exec(path))) return has((l) => getSession(Number(m![1]), l));
  if ((m = /^\/study\/(\d+)$/.exec(path))) return has((l) => getLesson(Number(m![1]), l));
  return [...OFFERED_LANGS];
}

/**
 * When a content page's meaning last changed, in that edition's language: its file's `updated`
 * (F201; content files carry their dates because Railway builds have no git history). Hubs and
 * app pages get none rather than a made-up date.
 */
function updatedOf(path: string, lang: Lang): string | null {
  let m: RegExpExecArray | null;
  if ((m = /^\/questions\/([^/]+)$/.exec(path))) return getQuestion(m[1], lang)?.updated ?? null;
  if ((m = /^\/practices\/([^/]+)$/.exec(path))) return getPractice(m[1], lang)?.updated ?? null;
  if ((m = /^\/study\/families\/([^/]+)$/.exec(path))) return getFamily(m[1], lang)?.updated ?? null;
  if ((m = /^\/course\/(\d+)$/.exec(path))) return getSession(Number(m[1]), lang)?.updated ?? null;
  if ((m = /^\/study\/(\d+)$/.exec(path))) return getLesson(Number(m[1]), lang)?.updated ?? null;
  if ((m = /^\/follow\/(?:first-weeks\/)?([^/]+)$/.exec(path))) return getFollowPiece(m[1], lang)?.updated ?? null;
  if ((m = /^\/about\/([^/]+)$/.exec(path))) return getLibrary().colophon.articles.find((a) => a.slug === m![1])?.updated ?? null;
  return null;
}

const lastModified = (path: string, lang: Lang) => {
  const d = updatedOf(path, lang);
  return d ? { lastModified: d } : {};
};
