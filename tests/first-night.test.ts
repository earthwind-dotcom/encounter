import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';
import { getFirstNight } from '@/lib/first-night';
import { FIRST_NIGHT_HREF, FIRST_NIGHT_PARTS, FIRST_NIGHT_SUMMARY_HREF, FN, firstNightHref, firstNightKey, trackStates } from '@/lib/first-night-copy';
import { gateFor } from '@/lib/access';
import { isYouRoute } from '@/lib/shell-routes';
import { getSessions } from '@/lib/content';
import { LEADER_PART_KEYS, LeaderMeta } from '@/lib/schemas';
import { isItemKey } from '@/lib/courses';

/**
 * Before your first night (critic panel F125): a short leader track under the facilitator desk.
 * Built from the group kit and the facilitator notes; a checklist and a "try it" step on every
 * piece; a printable summary; reachable from the desk and the kit.
 */
const ROOT = path.resolve(__dirname, '..');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const DIR = path.join(ROOT, 'content/leaders');
const files = readdirSync(DIR).filter((f) => f.endsWith('.md'));
const LABEL = /\*\[([^\]]*)\]\*(?!\()/g;

describe('the pieces (content/leaders)', () => {
  const en = getFirstNight('en');

  it('has four to six short pieces, in two parts, in order', () => {
    expect(en.length).toBeGreaterThanOrEqual(4);
    expect(en.length).toBeLessThanOrEqual(6);
    expect(en.map((p) => p.order)).toEqual([...en.map((p) => p.order)].sort((a, b) => a - b));
    for (const p of en) {
      expect(Object.keys(FIRST_NIGHT_PARTS), p.slug).toContain(p.part);
      expect(p.minutes, p.slug).toBeGreaterThan(0);
      expect(p.minutes, p.slug).toBeLessThanOrEqual(6);
      // Short: a few minutes' reading.
      expect(p.body.split(/\s+/).length, p.slug).toBeLessThan(500);
    }
  });

  it('validates every file against LeaderMeta, whose parts match the track', () => {
    expect([...LEADER_PART_KEYS].sort()).toEqual(Object.keys(FIRST_NIGHT_PARTS).sort());
    for (const f of files) expect(LeaderMeta.safeParse(matter(read(`content/leaders/${f}`)).data).success, f).toBe(true);
    expect(LeaderMeta.safeParse({ ...matter(read('content/leaders/the-night.md')).data, part: 'later' }).success).toBe(false);
    expect(LeaderMeta.safeParse({ ...matter(read('content/leaders/the-night.md')).data, checklist: ['one'] }).success).toBe(false);
  });

  it('gives every piece a checklist, a try-it step with a link, and the material it was built from', () => {
    for (const l of ['en', 'es'] as const) {
      for (const p of getFirstNight(l)) {
        expect(p.checklist.length, `${l} ${p.slug}`).toBeGreaterThanOrEqual(3);
        expect(p.checklist.length, `${l} ${p.slug}`).toBeLessThanOrEqual(5);
        expect(p.tryIt.title && p.tryIt.body && p.tryIt.link, `${l} ${p.slug}`).toBeTruthy();
        expect(p.tryIt.href.startsWith('/'), `${l} ${p.slug}`).toBe(true);
        expect(p.from.length, `${l} ${p.slug}`).toBeGreaterThan(0);
      }
    }
  });

  it('has a Spanish twin for every piece, with the same frontmatter keys and links', () => {
    for (const f of files.filter((x) => !/\.(es|pt)\.md$/.test(x))) {
      const es = f.replace(/\.md$/, '.es.md');
      expect(existsSync(path.join(DIR, es)), es).toBe(true);
      const a = matter(read(`content/leaders/${f}`)).data;
      const b = matter(read(`content/leaders/${es}`)).data;
      expect(Object.keys(b).filter((k) => k !== 'source_hash').sort(), es).toEqual(Object.keys(a).sort());
      expect(b.try.href, es).toBe(a.try.href);
      expect(b.from.map((x: { href: string }) => x.href), es).toEqual(a.from.map((x: { href: string }) => x.href));
      expect(b.checklist.length, es).toBe(a.checklist.length);
    }
    for (const p of getFirstNight('es')) expect(p.translated, p.slug).toBe(true);
  });

  it('follows the editorial rules: no em dashes, only the five labels, ends on an open door', () => {
    for (const f of files) {
      const text = read(`content/leaders/${f}`);
      expect(text, f).not.toMatch(/—/);
      for (const m of text.matchAll(LABEL)) expect(m[1].trim(), `${f}: [${m[1]}]`).toMatch(/^(consensus|strong majority|debated|our read|rejected)\b/i);
    }
    for (const l of ['en', 'es'] as const)
      for (const p of getFirstNight(l)) expect(p.body.split(/^## /m).pop(), `${l} ${p.slug}`).toMatch(/^(Where this leaves you|¿Y ahora qué\?)/);
  });

  it('adds no phone numbers and points disclosures to real help (/talk, or /safeguarding once it exists)', () => {
    const safe = existsSync(path.join(ROOT, 'src/app/[lang]/safeguarding/page.tsx')) ? '/safeguarding' : '/talk';
    // source_hash (F240) and the published/updated dates (F201) are bookkeeping, not text a reader sees.
    for (const f of files) expect(read(`content/leaders/${f}`).replace(/^(source_hash|published|updated): .*$/gm, ''), f).not.toMatch(/\d{3,}/);
    for (const l of ['en', 'es'] as const) {
      const hurt = getFirstNight(l).find((p) => p.slug === 'when-it-hurts')!;
      expect(hurt.body, l).toContain(`](${safe})`);
      expect(hurt.tryIt.href, l).toBe(safe);
    }
    for (const l of ['en', 'es', 'pt'] as const) expect(FN.safeBody[l]).not.toMatch(/\d/);
  });

  it('links only to pages that exist', () => {
    const sessions = new Set(getSessions('en').map((s) => `/course/${s.n}`));
    const known = new Set(['/facilitate', '/facilitate/group-kit', '/facilitate/group-kit/run-sheet', '/facilitate/gospel-plainly', '/questions', '/talk', '/safeguarding', ...sessions]);
    for (const l of ['en', 'es'] as const) {
      for (const p of getFirstNight(l)) {
        const hrefs = [p.tryIt.href, ...p.from.map((f) => f.href), ...[...p.body.matchAll(/\]\((\/[^)#?]*)/g)].map((m) => m[1])];
        for (const h of hrefs) expect(known.has(h), `${l} ${p.slug} -> ${h}`).toBe(true);
      }
    }
    expect(existsSync(path.join(ROOT, 'src/app/[lang]/safeguarding/page.tsx')) || !files.some((f) => read(`content/leaders/${f}`).includes('/safeguarding'))).toBe(true);
  });
});

describe('progress: "I\'ve done this"', () => {
  it('stores marks under a key toggleProgress accepts', () => {
    // toggleProgress checks isItemKey (src/lib/courses.ts), the one list of keys it accepts.
    expect(read('src/app/actions.ts')).toMatch(/!isItemKey\(itemKey\)/);
    for (const p of getFirstNight('en')) expect(isItemKey(firstNightKey(p.slug)), p.slug).toBe(true);
    // Never mixes with the learner's course and study progress.
    expect(firstNightKey('the-night')).toBe('leader:first-night/the-night');
  });

  it('lights the first not-done piece as here and the one after as next', () => {
    const slugs = ['a', 'b', 'c', 'd'];
    expect(trackStates(slugs, new Set())).toEqual({ a: 'here', b: 'next', c: 'ahead', d: 'ahead' });
    expect(trackStates(slugs, new Set([firstNightKey('a'), firstNightKey('c')]))).toEqual({ a: 'done', b: 'here', c: 'done', d: 'next' });
    expect(trackStates(slugs, new Set(slugs.map(firstNightKey)))).toEqual({ a: 'done', b: 'done', c: 'done', d: 'done' });
    expect(trackStates(slugs, new Set(['course:1']))).toEqual({ a: 'here', b: 'next', c: 'ahead', d: 'ahead' });
  });
});

describe('the routes', () => {
  const app = (r: string) => read(`src/app/[lang]${r}/page.tsx`);

  it('sit with the facilitators: member-gated, facilitator-only, never indexed, filed under You', () => {
    for (const r of [FIRST_NIGHT_HREF, firstNightHref('the-night'), FIRST_NIGHT_SUMMARY_HREF]) {
      expect(gateFor(r)?.kind, r).toBe('members');
      expect(isYouRoute(r), r).toBe(true);
    }
    for (const f of ['/facilitate/first-night', '/facilitate/first-night/[slug]', '/facilitate/first-night/summary']) {
      const src = app(f);
      expect(src, f).toMatch(/requireFacilitator\(\)/);
      expect(src, f).toMatch(/index: false/);
    }
  });

  it('uses the merged path and LMS components', () => {
    expect(app('/facilitate/first-night')).toMatch(/<CoursePath\s+kind="track"/);
    expect(app('/facilitate/first-night/[slug]')).toMatch(/<JourneyTrack/);
    expect(app('/facilitate/first-night/[slug]')).toMatch(/<LearnerTools/);
    expect(app('/facilitate/first-night/summary')).toMatch(/<PrintButton/);
  });

  it('is reachable from the desk and the group kit, with one line on the desk', () => {
    const desk = app('/facilitate');
    expect(desk.match(/FIRST_NIGHT_HREF/g)?.length).toBe(2); // the import and the one link
    expect(app('/facilitate/group-kit')).toMatch(/href=\{(lhref\(lang, )?FIRST_NIGHT_HREF\)?\}/);
  });

  it('leaves the held routes alone (PR #73 groups, PR #77 safeguarding)', () => {
    for (const r of ['groups/page.tsx', 'groups/[id]/page.tsx']) {
      const f = path.join(ROOT, 'src/app/[lang]/facilitate', r);
      if (existsSync(f)) expect(readFileSync(f, 'utf8')).not.toMatch(/first-night/);
    }
  });

  it('has its interface copy in English, Spanish and Portuguese, with no em dashes', () => {
    for (const [k, v] of Object.entries(FN)) {
      for (const l of ['en', 'es', 'pt'] as const) {
        expect(v[l], `${k}.${l}`).toBeTruthy();
        expect(v[l], `${k}.${l}`).not.toMatch(/—/);
      }
    }
    for (const p of Object.values(FIRST_NIGHT_PARTS)) for (const l of ['en', 'es', 'pt'] as const) expect(p.title[l] && p.q[l]).toBeTruthy();
  });
});
