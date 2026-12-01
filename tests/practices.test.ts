import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPractice, getPractices, PRACTICE_KINDS, practiceKey } from '@/lib/practices';
import { getQuestions, getSessions } from '@/lib/content';
import { getLessons } from '@/lib/study';
import { gateFor } from '@/lib/access';

/**
 * Practices (content/practices): the "Try This" cards. Each says what it is, why, how, what goes
 * wrong, and ends on an open door, in Encounter's voice. See docs/EDITORIAL.md.
 */
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'content/practices');
const practices = getPractices('en');

const routes = new Set<string>([
  '/talk', '/questions', '/study', '/course', '/practices',
  ...practices.map((p) => `/practices/${p.slug}`),
  ...getQuestions('en').map((q) => `/questions/${q.slug}`),
  ...getSessions().map((s) => `/course/${s.n}`),
  ...getLessons('en').map((l) => `/study/${l.n}`),
  '/library/reflections/psalm88',
]);

describe('practices', () => {
  it('has the eight practices, in a clean order, each with a known kind', () => {
    expect(practices.length).toBeGreaterThanOrEqual(8);
    const orders = practices.map((p) => p.order);
    expect(new Set(orders).size).toBe(orders.length);
    for (const p of practices) expect(Object.keys(PRACTICE_KINDS), p.slug).toContain(p.kind);
  });

  it('gives every practice the five parts, ending on an open door', () => {
    const parts = ['## What it is', '## Why people do this', '## How to do it', '## If it goes badly', '## Where this leaves you'];
    for (const p of practices) {
      let at = -1;
      for (const h of parts) {
        const i = p.body.indexOf(h);
        expect(i, `${p.slug}: ${h}`).toBeGreaterThan(at);
        at = i;
      }
      expect(p.short.length, p.slug).toBeGreaterThan(40);
      expect(p.time, p.slug).not.toBe('');
    }
  });

  it('follows the voice rules: no em dashes, no church words left untranslated in the summary', () => {
    for (const f of readdirSync(DIR).filter((x) => x.endsWith('.md'))) {
      expect(readFileSync(path.join(DIR, f), 'utf8'), f).not.toMatch(/—/);
    }
    for (const p of practices) expect(p.short, p.slug).not.toMatch(/\b(sin|saved|gospel|repent|scripture|fellowship)\b/i);
  });

  it('keeps every confidence label on one line', () => {
    for (const f of readdirSync(DIR).filter((x) => x.endsWith('.md'))) {
      for (const m of readFileSync(path.join(DIR, f), 'utf8').matchAll(/\*\[([^\]]*)\]\*/g)) expect(m[1], f).not.toMatch(/\n/);
    }
  });

  it('links only to pages that exist', () => {
    for (const p of practices) {
      const hrefs = [...p.related.map((r) => r.href), ...[...p.body.matchAll(/\]\((\/[^)#\s]*)/g)].map((m) => m[1])];
      for (const h of hrefs) expect(routes.has(h), `${p.slug} -> ${h}`).toBe(true);
    }
  });

  it('cites sources with a year, and the practices are public', () => {
    for (const p of practices) for (const s of p.sources) expect(s, p.slug).toMatch(/\d{4}/);
    expect(gateFor('/practices')).toBeNull();
    for (const p of practices) expect(gateFor(`/practices/${p.slug}`), p.slug).toBeNull();
  });

  it('checks in under its own key, and has every practice in Spanish and Portuguese', () => {
    expect(practiceKey('lament')).toBe('practice:lament');
    for (const lang of ['es', 'pt'] as const) for (const p of practices) expect(getPractice(p.slug, lang)?.translated, `${lang} ${p.slug}`).toBe(true);
    expect(getPractice('nope')).toBeNull();
  });
});
