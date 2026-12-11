import type { MetadataRoute } from 'next';
import { getLibrary, getQuestions, LIBRARY_SECTIONS } from '@/lib/content';
import { getPractices } from '@/lib/practices';
import { getFirstWeeks } from '@/lib/follow';
import { getFamilies } from '@/lib/word-families';

const BASE = process.env.SITE_URL ?? (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : 'http://localhost:3000');

/** The public front door only (see `src/lib/access.ts`): every answer, the first session and lesson, the Library index. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lib = getLibrary();
  const paths = [
    '/', '/questions', '/course', '/course/1', '/study', '/study/1', '/library', '/talk', '/privacy', '/safeguarding', '/course/pathway/offer',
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
  return paths.map((p) => ({ url: `${BASE}${p}` }));
}
