import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import matter from 'gray-matter';
import { getAllQuestions, getDraftQuestions, getQuestion, getQuestions, getSessions, questionForViewer } from '@/lib/content';
import { search } from '@/lib/search';
import { describeItem } from '@/lib/describe-item';
import { CONFIDENCE } from '@/lib/i18n';
import sitemap from '@/app/sitemap';

/**
 * Hard Questions marked `status: draft` wait for a scholar and a pastor (PR 21, critic panel
 * 2026-12). They must never reach a reader: not in a list, search, the sitemap or at their address,
 * except for an admin previewing them. They still have to meet the editorial rules, so review
 * starts from a page that already passes the machine checks.
 */
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'content/questions');
const draftFiles = readdirSync(DIR)
  .filter((f) => /^[a-z0-9-]+\.md$/.test(f))
  .filter((f) => matter(readFileSync(path.join(DIR, f), 'utf8')).data.status === 'draft');
const draftSlugs = draftFiles.map((f) => f.replace(/\.md$/, ''));
const LANGS = ['en', 'es', 'pt'] as const;

describe('draft hard questions are hidden', () => {
  it('has the four drafts from the critic panel on disk', () => {
    expect(draftSlugs).toEqual(expect.arrayContaining(['old-testament-god', 'miracles', 'slavery', 'why-sacrifice']));
    expect(getDraftQuestions('en').map((q) => q.slug).sort()).toEqual([...draftSlugs].sort());
  });

  it('leaves them out of every list, in every language', () => {
    for (const lang of LANGS) {
      const listed = getQuestions(lang).map((q) => q.slug);
      for (const slug of draftSlugs) {
        expect(listed, `${lang}: ${slug}`).not.toContain(slug);
        expect(getQuestion(slug, lang), `${lang}: ${slug}`).toBeNull();
      }
    }
  });

  it('leaves them out of search', () => {
    for (const lang of LANGS) {
      for (const q of getDraftQuestions(lang)) {
        const hits = search(q.title.replace(/[?"']/g, ''), lang, 200).map((h) => h.href);
        expect(hits, `${lang}: ${q.slug}`).not.toContain(`/questions/${q.slug}`);
      }
    }
    // A word only the drafts use, so the check can't pass by accident.
    expect(search('marcion', 'en', 200).map((h) => h.href)).not.toContain('/questions/old-testament-god');
    expect(search('onesimus', 'en', 200).map((h) => h.href)).not.toContain('/questions/slavery');
  });

  it('leaves them out of the sitemap', () => {
    const urls = sitemap().map((e) => e.url);
    for (const slug of draftSlugs) expect(urls.some((u) => u.endsWith(`/questions/${slug}`)), slug).toBe(false);
    expect(urls.some((u) => u.endsWith('/questions/hell'))).toBe(true);
  });

  it('does not describe them anywhere an item is named (notes, progress)', () => {
    for (const q of getDraftQuestions('en')) expect(describeItem(`question:${q.slug}`, 'en').title, q.slug).not.toBe(q.title);
  });

  it('serves them at their address to an admin only', () => {
    for (const lang of LANGS) {
      for (const slug of draftSlugs) {
        expect(questionForViewer(slug, lang, false), `${lang}: ${slug}`).toBeNull();
        const q = questionForViewer(slug, lang, true);
        expect(q?.slug, `${lang}: ${slug}`).toBe(slug);
        expect(q?.draft).toBe(true);
      }
    }
    // A published answer is the same for everyone.
    expect(questionForViewer('hell', 'en', false)?.slug).toBe('hell');
    expect(questionForViewer('no-such-question', 'en', true)).toBeNull();
  });

  it('is decided by frontmatter alone: no other question is hidden', () => {
    expect(getAllQuestions('en').length).toBe(getQuestions('en').length + draftSlugs.length);
  });
});

describe('draft hard questions still meet the editorial rules', () => {
  const allowed = new Set(Object.keys(CONFIDENCE));
  const sessions = new Set(getSessions().map((s) => s.n));
  const drafts = getDraftQuestions('en');

  it('have a title, short answer, labelled standing, reading, sessions and an open door', () => {
    for (const q of drafts) {
      expect(q.title, q.slug).toMatch(/\?$/);
      expect(q.short.length, q.slug).toBeGreaterThan(80);
      expect(q.standing.length, q.slug).toBeGreaterThan(0);
      for (const s of q.standing) expect(allowed.has(s.label), `${q.slug}: ${s.label}`).toBe(true);
      expect(q.reading.length, q.slug).toBeGreaterThan(0);
      expect(q.sessions.length, q.slug).toBeGreaterThan(0);
      for (const n of q.sessions) expect(sessions.has(n), `${q.slug} -> ${n}`).toBe(true);
      expect(q.body, q.slug).toMatch(/## Where this leaves you/);
      expect(q.reviewed, q.slug).toBe(false);
    }
  });

  it('use order numbers no published question uses', () => {
    const used = new Set(getQuestions('en').map((q) => q.order));
    const mine = drafts.map((q) => q.order);
    for (const o of mine) expect(used.has(o), String(o)).toBe(false);
    expect(new Set(mine).size).toBe(mine.length);
  });

  it('never link a published page to a draft', () => {
    const published = readdirSync(DIR).filter((f) => f.endsWith('.md') && !draftSlugs.some((s) => f.startsWith(`${s}.`)));
    for (const f of published) {
      const text = readFileSync(path.join(DIR, f), 'utf8');
      for (const slug of draftSlugs) expect(text, `${f} -> ${slug}`).not.toContain(`/questions/${slug}`);
    }
  });
});
