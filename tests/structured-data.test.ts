import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  articleLd, authorLd, breadcrumbLd, collectionLd, courseLd, isoMinutes, learningResourceLd, ldGraph, organizationLd, serializeLd, websiteLd,
  type JsonLd,
} from '@/lib/seo';
import { getLibrary, getQuestion, getQuestions, getSessions } from '@/lib/content';
import { getPractices } from '@/lib/practices';
import { getLessons } from '@/lib/study';
import { getFamilies } from '@/lib/word-families';
import { getRegister } from '@/lib/reviews';
import { BYLINE_COPY } from '@/components/byline';
import { REVIEW_COPY } from '@/lib/reviews';

/**
 * F197: every page type prints schema.org JSON-LD, and every shape carries what Google's and
 * schema.org's docs require for that type. These schemas are the contract; they are strict about
 * the fields that matter and honest by rule: no ratings, no invented reviews, no FAQPage.
 */
const BASE = 'https://encounter.example';
const url = z.string().regex(/^https:\/\/encounter\.example(\/|$)/);
const idRef = z.object({ '@id': url });
const lang = z.enum(['en', 'es-MX', 'pt-BR']);
const duration = z.string().regex(/^PT(\d+H)?(\d+M)?$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const Person = z.object({ '@type': z.literal('Person'), '@id': url, name: z.literal('Irwin Ortega'), url, image: url });
const Organization = z.object({ '@type': z.literal('Organization'), '@id': url, name: z.literal('Encounter'), url, logo: url, founder: idRef });
const WebSite = z.object({
  '@type': z.literal('WebSite'), '@id': url, name: z.string(), url, description: z.string().min(40), inLanguage: lang, publisher: idRef,
  potentialAction: z.object({
    '@type': z.literal('SearchAction'),
    target: z.object({ '@type': z.literal('EntryPoint'), urlTemplate: z.string().regex(/^https:\/\/encounter\.example\/search\?q=\{search_term_string\}$/) }),
    'query-input': z.literal('required name=search_term_string'),
  }),
});
const Breadcrumbs = z.object({
  '@type': z.literal('BreadcrumbList'),
  itemListElement: z.array(z.object({ '@type': z.literal('ListItem'), position: z.number().int().positive(), name: z.string().min(1), item: url })).min(2),
}).refine((b) => b.itemListElement.every((x, i) => x.position === i + 1), 'positions count from 1');
const Course = z.object({
  '@type': z.literal('Course'), '@id': url, name: z.string().min(3), description: z.string().min(40), url, inLanguage: lang,
  isAccessibleForFree: z.literal(true),
  provider: z.object({ '@type': z.literal('Organization'), '@id': url, name: z.string(), url }),
  author: idRef,
  offers: z.object({ '@type': z.literal('Offer'), category: z.literal('Free'), price: z.literal(0), priceCurrency: z.string().length(3) }),
  hasCourseInstance: z.object({ '@type': z.literal('CourseInstance'), courseMode: z.literal('Online'), courseWorkload: duration, inLanguage: lang }),
  syllabusSections: z.array(z.object({ '@type': z.literal('Syllabus'), name: z.string().min(3), url, timeRequired: duration })).min(1),
});
const LearningResource = z.object({
  '@type': z.literal('LearningResource'), '@id': url, name: z.string().min(3), description: z.string().min(5), url, inLanguage: lang,
  learningResourceType: z.literal('Lesson'), datePublished: day, dateModified: day, timeRequired: duration, position: z.number().int().positive(), isAccessibleForFree: z.literal(true),
  conditionsOfAccess: z.string().optional(),
  isPartOf: z.object({ '@type': z.literal('Course'), '@id': url, name: z.string(), url }),
  author: idRef, publisher: idRef,
});
const Work = z.object({
  '@type': z.enum(['Book', 'ScholarlyArticle', 'CreativeWork']), name: z.string().min(1),
  author: z.object({ '@type': z.literal('Person'), name: z.string().min(1) }).optional(),
  datePublished: z.string().optional(),
  publisher: z.object({ '@type': z.literal('Organization'), name: z.string() }).optional(),
  isPartOf: z.object({ '@type': z.literal('Periodical'), name: z.string() }).optional(),
}).strict();
const WebPage = z.object({
  '@type': z.literal('WebPage'), '@id': url, url, name: z.string(), inLanguage: lang, isPartOf: idRef,
  reviewedBy: z.array(z.object({ '@type': z.literal('Person'), name: z.string() })).min(1).optional(),
  lastReviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateModified: day,
}).strict();
const ArticleBase = z.strictObject({
  '@type': z.literal('Article'), '@id': url, headline: z.string().min(5).max(110), description: z.string().min(20), inLanguage: lang,
  datePublished: day, dateModified: day,
  mainEntityOfPage: idRef,
  author: z.object({ '@type': z.literal('Person'), '@id': url, name: z.literal('Irwin Ortega'), url }),
  publisher: z.object({ '@type': z.literal('Organization'), '@id': url, name: z.literal('Encounter'), logo: z.object({ '@type': z.literal('ImageObject'), url }) }),
  isPartOf: z.object({ '@type': z.literal('CollectionPage'), '@id': url, name: z.string() }),
  image: url.optional(),
});
const ordered = (a: { datePublished: string; dateModified: string }) => a.dateModified >= a.datePublished;
const Article = ArticleBase.extend({ citation: z.array(Work).min(1) }).refine(ordered, 'dateModified is never before datePublished');
/** Practices and Library articles: the same Article, citing works only when the page lists some. */
const ArticleMaybeCiting = ArticleBase.extend({ citation: z.array(Work).min(1).optional() }).refine(ordered, 'dateModified is never before datePublished');
const Collection = z.object({
  '@type': z.literal('CollectionPage'), '@id': url, url, name: z.string(), description: z.string(), inLanguage: lang, isPartOf: idRef,
  mainEntity: z.object({ '@type': z.literal('ItemList'), numberOfItems: z.number(), itemListElement: z.array(z.object({ '@type': z.literal('ListItem'), position: z.number(), name: z.string(), url })).min(1) }),
});

const graph = (d: JsonLd) => {
  expect(d['@context']).toBe('https://schema.org');
  return d['@graph'] as JsonLd[];
};
const ofType = (nodes: JsonLd[], t: string) => nodes.filter((n) => n['@type'] === t);

beforeEach(() => vi.stubEnv('SITE_URL', `${BASE}/`));
afterEach(() => vi.unstubAllEnvs());

describe('structured data shapes', () => {
  it('home: Organization, WebSite with a search action, and the author', () => {
    for (const l of ['en', 'es', 'pt'] as const) {
      const g = graph(ldGraph(organizationLd(), websiteLd(l), authorLd()));
      Organization.parse(ofType(g, 'Organization')[0]);
      WebSite.parse(ofType(g, 'WebSite')[0]);
      Person.parse(ofType(g, 'Person')[0]);
    }
  });

  it('/course and /study: a free online Course whose syllabus is every session or lesson', () => {
    for (const l of ['en', 'es'] as const) {
      const sessions = getSessions(l);
      const c = Course.parse(courseLd({ path: '/course', name: 'Encounter: The Course', description: 'Sessions from first curiosity to following Jesus: the sources, the person, the claim.', lang: l, parts: sessions.map((s) => ({ name: `Session ${s.n}: ${s.title}`, path: `/course/${s.n}`, minutes: s.minutes })) }));
      expect(c.syllabusSections).toHaveLength(sessions.length);
      expect(c.hasCourseInstance.courseWorkload).toBe(isoMinutes(sessions.reduce((a, s) => a + s.minutes, 0)));
      const lessons = getLessons(l);
      Course.parse(courseLd({ path: '/study', name: 'Encounter: Reading the Bible Well', description: 'Lessons on reading any passage of the Bible carefully: observe, investigate, interpret, reflect.', lang: l, parts: lessons.map((x) => ({ name: `Lesson ${x.pos}: ${x.title}`, path: `/study/${x.n}`, minutes: x.minutes })) }));
    }
  });

  it('sessions and lessons: a LearningResource that is part of its course', () => {
    for (const s of getSessions('en')) {
      LearningResource.parse(learningResourceLd({ path: `/course/${s.n}`, name: `Session ${s.n}: ${s.title}`, description: s.question, lang: 'en', minutes: s.minutes, position: s.n, course: { name: 'The Course', path: '/course' }, free: s.n === 1, published: s.published, updated: s.updated }));
    }
    const gated = learningResourceLd({ path: '/study/2', name: 'Lesson 2: x', description: 'A question?', lang: 'es', minutes: 12, position: 2, course: { name: 'Curso', path: '/study' }, free: false, published: '2026-09-28', updated: '2026-12-10' });
    expect(LearningResource.parse(gated).conditionsOfAccess).toBe('A free account');
  });

  it('Hard Questions: an Article citing its reading list, in the language it is written in', () => {
    for (const l of ['en', 'es'] as const) {
      for (const q of getQuestions(l)) {
        const [page, article] = articleLd({ path: `/questions/${q.slug}`, headline: q.title, description: q.short, lang: q.lang, citations: q.works, hub: { name: 'Hard Questions', path: '/questions' }, reviews: [], image: `/questions/${q.slug}/opengraph-image`, published: q.published, updated: q.updated });
        WebPage.parse(page);
        const a = Article.parse(article);
        expect(a.inLanguage, q.slug).toBe(q.lang === 'en' ? 'en' : 'es-MX');
        // Every registered work in the reading list is cited, with nothing added.
        expect(a.citation.map((c) => c.name), q.slug).toEqual(q.works.map((w) => w.title));
      }
    }
  });

  it('word families: an Article citing its sources', () => {
    for (const l of ['en', 'es', 'pt'] as const) {
      for (const f of getFamilies(l)) {
        const [page, article] = articleLd({ path: `/study/families/${f.slug}`, headline: f.title, description: f.short, lang: f.lang, citations: f.works, hub: { name: 'Word families', path: '/study/families' }, reviews: [], published: f.published, updated: f.updated });
        WebPage.parse(page);
        expect(Article.parse(article).citation.map((c) => c.name), f.slug).toEqual(f.works.map((w) => w.title));
      }
    }
  });

  it('dates every session, lesson, answer, practice and Library article from its own file', () => {
    for (const l of ['en', 'es', 'pt'] as const) {
      for (const x of getLessons(l)) {
        const r = LearningResource.parse(learningResourceLd({ path: `/study/${x.n}`, name: `Lesson ${x.pos}: ${x.title}`, description: x.question, lang: l, minutes: x.minutes, position: x.pos, course: { name: 'C', path: '/study' }, free: true, published: x.published, updated: x.updated }));
        expect(r.dateModified >= r.datePublished, `lesson ${x.n}`).toBe(true);
      }
      for (const p of getPractices(l)) {
        const [page, article] = articleLd({ path: `/practices/${p.slug}`, headline: p.title, description: p.short, lang: p.lang, citations: p.works, hub: { name: 'Practices', path: '/practices' }, reviews: [], published: p.published, updated: p.updated });
        expect(WebPage.parse(page).dateModified).toBe(p.updated);
        expect(ArticleMaybeCiting.parse(article).datePublished, p.slug).toBe(p.published);
      }
    }
    // A translation's dates are its own file's, not its English original's.
    const es = getQuestions('es').find((q) => q.translated && q.updated !== getQuestion(q.slug, 'en')?.updated);
    expect(es, 'some Spanish answer was updated on another day than its English').toBeTruthy();
    for (const s of Object.values(getLibrary())) {
      for (const a of s.articles) {
        const [, article] = articleLd({ path: `/library/x/${a.slug}`, headline: `Roots: ${a.title.en ?? a.slug}`, description: `${a.text.slice(0, 160)} `.padEnd(20, '.'), lang: 'en', citations: [], hub: { name: 'Roots', path: '/library/roots' }, reviews: [], published: a.published, updated: a.updated });
        expect(ArticleMaybeCiting.parse(article)).not.toHaveProperty('citation');
      }
    }
  });

  it('claims a review only when the ledger names someone', () => {
    const base = { path: '/questions/x', headline: 'A question here', description: 'A short answer that is long enough.', lang: 'en' as const, citations: [{ title: 'A Book' }], hub: { name: 'Hard Questions', path: '/questions' }, published: '2026-09-28', updated: '2026-12-10' };
    expect(articleLd({ ...base, reviews: [] })[0]).not.toHaveProperty('reviewedBy');
    const reviewed = WebPage.parse(articleLd({ ...base, reviews: [{ name: 'J. Doe', date: '2026-11-02' }, { name: 'A. Roe', date: '2026-12-01' }] })[0]);
    expect(reviewed.lastReviewed).toBe('2026-12-01');
    // Today the register names nobody, so no page may claim a review.
    if (getRegister().people.length === 0) for (const q of getQuestions('en')) expect(q.reviews).toEqual([]);
  });

  it('/questions: a CollectionPage listing every answer; breadcrumbs count from 1', () => {
    const qs = getQuestions('en');
    const c = Collection.parse(collectionLd({ path: '/questions', name: 'Hard Questions', description: 'Honest answers.', lang: 'en', items: qs.map((q) => ({ name: q.title, path: `/questions/${q.slug}` })) }));
    expect(c.mainEntity.numberOfItems).toBe(qs.length);
    Breadcrumbs.parse(breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: 'Hard Questions', path: '/questions' }, { name: 'Q', path: '/questions/q' }]));
  });

  it('is honest: no ratings, no review objects, no FAQPage or QAPage anywhere', () => {
    const q = getQuestions('en')[0];
    const all = serializeLd(ldGraph(
      organizationLd(), websiteLd('en'), authorLd(),
      articleLd({ path: `/questions/${q.slug}`, headline: q.title, description: q.short, lang: 'en', citations: q.works, hub: { name: 'Hard Questions', path: '/questions' }, reviews: [], published: q.published, updated: q.updated }),
      courseLd({ path: '/course', name: 'C', description: 'D', lang: 'en', parts: [{ name: 'S', path: '/course/1', minutes: 30 }] }),
    ));
    expect(all).not.toMatch(/aggregateRating|"review"|ratingValue|FAQPage|QAPage/);
  });

  it('serializes safely for a script tag', () => {
    const out = serializeLd({ name: '</script><script>alert(1)</script>\u2028' });
    expect(out).not.toMatch(/<|\u2028/);
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>\u2028' });
  });

  it('isoMinutes', () => {
    expect(isoMinutes(45)).toBe('PT45M');
    expect(isoMinutes(60)).toBe('PT1H');
    expect(isoMinutes(605)).toBe('PT10H5M');
  });
});

describe('pages print their JSON-LD and byline', () => {
  const src = (p: string) => readFileSync(path.resolve(__dirname, '../src/app/[lang]', p), 'utf8');
  it.each([
    ['page.tsx', /organizationLd\(\).*websiteLd\(lang\)/],
    ['course/page.tsx', /courseLd\(/],
    ['study/page.tsx', /courseLd\(/],
    ['course/[n]/page.tsx', /learningResourceLd\(/],
    ['study/[n]/page.tsx', /learningResourceLd\(/],
    ['questions/page.tsx', /collectionLd\(/],
    ['questions/[slug]/page.tsx', /articleLd\(/],
    ['study/families/page.tsx', /collectionLd\(/],
    ['study/families/[slug]/page.tsx', /articleLd\(/],
    ['practices/[slug]/page.tsx', /articleLd\(/],
    ['library/[section]/[slug]/page.tsx', /articleLd\(/],
  ])('%s', (file, helper) => {
    const s = src(file);
    expect(s).toMatch(/<JsonLd data=/);
    expect(s).toMatch(helper);
  });
  it.each(['course/[n]/page.tsx', 'study/[n]/page.tsx', 'questions/[slug]/page.tsx', 'study/families/[slug]/page.tsx'])('%s has a byline from the review ledger', (file) => {
    expect(src(file)).toMatch(/<Byline reviews=\{\w+\.reviews\}/);
  });
  it.each(['course/[n]/page.tsx', 'study/[n]/page.tsx', 'questions/[slug]/page.tsx', 'study/families/[slug]/page.tsx', 'practices/[slug]/page.tsx', 'library/[section]/[slug]/page.tsx'])('%s passes the content dates to its JSON-LD', (file) => {
    expect(src(file)).toMatch(/published: \w+\.published, updated: \w+\.updated|published: \w+\.published,\s+updated: \w+\.updated/);
  });
  it.each(['course/[n]/page.tsx', 'study/[n]/page.tsx', 'questions/[slug]/page.tsx', 'study/families/[slug]/page.tsx', 'practices/[slug]/page.tsx'])('%s shows the dates at the foot, in the review ledger', (file) => {
    expect(src(file)).toMatch(/<ReviewLedger reviews=\{(\w+)\.reviews\} published=\{\1\.published\} updated=\{\1\.updated\}/);
  });
  it('the byline says what the ledger says when nobody has reviewed', () => {
    for (const l of ['en', 'es', 'pt'] as const) expect(REVIEW_COPY.none[l]).toBe(`${BYLINE_COPY.none[l]}.`);
  });
});
