import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getQuestions, getSessions, questionsForSession } from '@/lib/content';
import { getPractice } from '@/lib/practices';
import { questionSessionProblems } from '@/lib/cross-links';
import { t } from '@/lib/i18n';

/** Sessions, Hard Questions and Practices link to each other (findings F31, F165, F166, F171). */
const ROOT = path.resolve(__dirname, '..');
const valid = new Set(getSessions().map((s) => s.n));

describe('session and question cross-links', () => {
  it('maps every question, in every language, to a real session or an explicit opt-out', () => {
    for (const lang of ['en', 'es', 'pt'] as const) {
      const problems = getQuestions(lang).flatMap((q) => questionSessionProblems(q, valid));
      expect(problems, lang).toEqual([]);
    }
  });

  it('fails a question with an empty sessions list and no reason', () => {
    expect(questionSessionProblems({ slug: 'x', sessions: [] }, valid)).toHaveLength(1);
    expect(questionSessionProblems({ slug: 'x', sessions: [99] }, valid)[0]).toMatch(/doesn't exist/);
    expect(questionSessionProblems({ slug: 'x', sessions: [], sessionsOptOut: 'Not a course topic.' }, valid)).toEqual([]);
  });

  it('keeps the Spanish sessions the same as the English', () => {
    const en = new Map(getQuestions('en').map((q) => [q.slug, q.sessions]));
    for (const q of getQuestions('es').filter((x) => x.translated)) expect(q.sessions, q.slug).toEqual(en.get(q.slug));
  });

  it('gives the four once-orphaned questions their sessions', () => {
    const by = new Map(getQuestions('en').map((q) => [q.slug, q.sessions]));
    expect(by.get('hell')).toEqual([7, 10]);
    expect(by.get('suffering')).toEqual([8, 12]);
    expect(by.get('holy-spirit')).toEqual([12, 13]);
    expect(by.get('other-religions')).toEqual([5, 9]);
  });

  it('finds the questions a session raises', () => {
    expect(questionsForSession(1).map((q) => q.slug)).toEqual(expect.arrayContaining(['bible-changed', 'gospels-written-later']));
    expect(questionsForSession(10).map((q) => q.slug)).toContain('hell');
    // Session 6 (the hard teachings) has no Hard Question yet; every other session raises one.
    const silent = getSessions().filter((s) => questionsForSession(s.n).length === 0).map((s) => s.n);
    expect(silent).toEqual([6]);
  });
});

describe('session practices link to the full guide', () => {
  it('points sessions 1, 3, 5, 8 and 9 at a practice that exists, the same in English and Spanish', () => {
    const want: Record<number, string> = { 1: 'read-mark', 3: 'silence-after-reading', 5: 'walk-back', 8: 'lament', 9: 'lament' };
    const es = new Map(getSessions('es').map((s) => [s.n, s.practiceSlug]));
    for (const s of getSessions('en')) {
      expect(s.practiceSlug, `session ${s.n}`).toBe(want[s.n]);
      expect(es.get(s.n), `session ${s.n} es`).toBe(s.practiceSlug);
      if (s.practiceSlug) for (const lang of ['en', 'es', 'pt'] as const) expect(getPractice(s.practiceSlug, lang), `${s.practiceSlug} ${lang}`).not.toBeNull();
    }
  });
});

describe('navigation', () => {
  const header = readFileSync(path.join(ROOT, 'src/components/site-header.tsx'), 'utf8');

  it('puts Practices in Learn, for members and visitors, on desktop and in the phone sheet', () => {
    expect(header).toMatch(/const tracks: LearnTrack\[\] = \[[\s\S]*?href: '\/practices'[\s\S]*?\];/);
    expect(header).toMatch(/phoneTracks: LearnTrack\[\] = \[\.\.\.tracks/);
  });

  it('names the desktop nav and the phone tab bar differently in every language', () => {
    expect(header).toMatch(/nav: t\('menuNav', lang\)/);
    for (const lang of ['en', 'es', 'pt'] as const) expect(t('menuNav', lang)).not.toBe(t('mainNav', lang));
  });
});
