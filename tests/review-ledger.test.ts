import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import matter from 'gray-matter';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { getRegister, ledgerProblems, parseReviews, REGISTER_COPY, REVIEW_COPY, reviewMonth } from '@/lib/reviews';
import { getAboutMd, getAboutPages, getQuestions, getSessions } from '@/lib/content';
import { getLessons } from '@/lib/study';
import { getPractices } from '@/lib/practices';
import { getFamilies } from '@/lib/word-families';
import { LANGS } from '@/lib/i18n';
import { ReviewLedger } from '@/components/review-ledger';
import { ReviewerRegister } from '@/components/reviewer-register';

/**
 * The review ledger and the reviewer register (F237). A page may only claim a review by a person
 * named in content/reviewers.json, in a role they hold, on a real past date. Until someone is
 * named, every page says it hasn't been reviewed, and the register says nobody is named.
 */
const ROOT = path.resolve(__dirname, '..');
const DIRS = ['questions', 'course', 'study', 'practices', 'words'];
const files = DIRS.flatMap((d) => readdirSync(path.join(ROOT, 'content', d)).filter((f) => f.endsWith('.md')).map((f) => path.join(ROOT, 'content', d, f)));

describe('the reviewer register', () => {
  const reg = getRegister();
  it('describes each kind of review in all three languages', () => {
    expect(reg.roles.map((r) => r.id)).toEqual(expect.arrayContaining(['scholar', 'sources', 'pastoral', 'language']));
    for (const r of reg.roles) for (const l of LANGS) for (const k of ['title', 'who', 'covers'] as const) expect(r[k][l]?.trim(), `${r.id}.${k}.${l}`).toBeTruthy();
  });
  it('names only real people with known roles (none yet)', () => {
    const ids = new Set<string>();
    for (const p of reg.people) {
      expect(ids.has(p.id), p.id).toBe(false);
      ids.add(p.id);
      expect(p.name.trim(), p.id).not.toBe('');
      for (const role of p.roles) expect(reg.roles.some((r) => r.id === role), `${p.id}: ${role}`).toBe(true);
    }
  });
  it('is an About page in English and Spanish', () => {
    expect(getAboutPages().some((p) => p.slug === 'reviewers')).toBe(true);
    expect(getAboutMd('reviewers', 'es')?.lang).toBe('es');
  });
  it('shows the honest empty state while nobody is named', () => {
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(createElement(ReviewerRegister, { lang }));
      for (const r of reg.roles) expect(html).toContain(r.title[lang].replace(/&/g, '&amp;'));
      if (reg.people.length === 0) expect(html).toContain(REGISTER_COPY.peopleEmpty[lang].replace(/"/g, '&quot;').slice(0, 30));
    }
  });
});

describe('the ledger in frontmatter', () => {
  it('every review names a registered person, a role they hold, a past date and a scope', () => {
    for (const f of files) {
      const reviews = parseReviews(matter(readFileSync(f, 'utf8')).data.reviews);
      expect(ledgerProblems(reviews), path.relative(ROOT, f)).toEqual([]);
    }
  });
  it('the old `reviewed: true` flag is gone; the ledger is the one source of truth', () => {
    for (const f of files) expect('reviewed' in matter(readFileSync(f, 'utf8')).data, path.relative(ROOT, f)).toBe(false);
  });
  it('catches a claim nobody can back up', () => {
    const fake = parseReviews([{ who: 'someone', role: 'scholar', date: '2099-01-01', scope: '' }]);
    const problems = ledgerProblems(fake, '2026-12-11');
    expect(problems.join(' ')).toMatch(/not in content\/reviewers\.json/);
    expect(problems.join(' ')).toMatch(/future/);
    expect(problems.join(' ')).toMatch(/no scope/);
    expect(ledgerProblems(parseReviews([{ who: 'x', role: 'ai-panel', date: '2026-12-09', scope: 'all' }]), '2026-12-11').join(' ')).toMatch(/unknown role/);
  });
  it('reads YAML dates and sorts newest first', () => {
    const r = parseReviews([{ who: 'a', role: 'sources', date: new Date('2026-01-02'), scope: 'x' }, { who: 'b', role: 'sources', date: '2026-03-04', scope: 'y' }]);
    expect(r.map((x) => x.date)).toEqual(['2026-03-04', '2026-01-02']);
    expect(reviewMonth('2026-12-09', 'es')).toMatch(/diciembre/);
  });
  it('every loader carries the ledger to its page', () => {
    for (const lang of LANGS) {
      for (const x of [...getQuestions(lang), ...getSessions(lang), ...getLessons(lang), ...getPractices(lang), ...getFamilies(lang)]) expect(Array.isArray(x.reviews)).toBe(true);
    }
  });
});

describe('what readers see', () => {
  it('a page with no review says so, in their language, and links to the register', () => {
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(createElement(ReviewLedger, { reviews: [], lang }));
      expect(html).toContain(REVIEW_COPY.none[lang]);
      expect(html).toContain(lang === 'en' ? 'href="/about/reviewers"' : `href="/${lang}/about/reviewers"`);
      expect(html).toContain('data-reviewed="no"');
    }
  });
  it('a reviewed page shows who, in what role, and when', () => {
    const html = renderToStaticMarkup(createElement(ReviewLedger, { reviews: [{ who: 'jdoe', role: 'pastoral', date: '2027-02-03', scope: 'Safety and tone' }], lang: 'en' }));
    expect(html).toContain('Pastoral');
    expect(html).toContain('February 2027');
    expect(html).toContain('Safety and tone');
    expect(html).toContain('data-reviewed="yes"');
    expect(html).not.toContain(REVIEW_COPY.none.en);
  });
});
