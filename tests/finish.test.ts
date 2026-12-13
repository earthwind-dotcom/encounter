import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { BAR, COURSE_FINISH, DOOR_IDS, DOORS, doorHref, FINISH, FIRST_IMPRESSION_KEY, firstImpression, IMPRESSION, STUDY_FINISH } from '@/lib/finish';
import { atLastStep } from '@/components/lms/step-signal';
import { DONE_STATE_MS } from '@/lib/completion';
import { describeItem } from '@/lib/describe-item';
import { LANGS } from '@/lib/i18n';
import { COURSES } from '@/lib/courses';

const root = path.resolve(__dirname, '..');
const read = (f: string) => readFileSync(path.join(root, f), 'utf8');

describe('finishing a course (F108, F52)', () => {
  it('has every word in English, Spanish and Portuguese, with no em dashes', () => {
    for (const set of [FINISH, COURSE_FINISH, STUDY_FINISH, IMPRESSION, BAR]) {
      for (const [k, rec] of Object.entries(set)) {
        for (const l of LANGS) {
          expect((rec as Record<string, string>)[l], `${k}.${l}`).toBeTruthy();
          expect((rec as Record<string, string>)[l]).not.toMatch(/—/);
        }
      }
    }
    for (const id of DOOR_IDS) for (const l of LANGS) expect(DOORS[id].label[l] && DOORS[id].body[l]).toBeTruthy();
  });

  it('opens the three anchored answers on the offer page, and the page has them', () => {
    expect(DOOR_IDS.map(doorHref)).toEqual(['/course/pathway/offer#yes', '/course/pathway/offer#not-yet', '/course/pathway/offer#no']);
    const answers = read('src/components/offer-answers.tsx');
    for (const id of DOOR_IDS) expect(answers).toContain(`id="${id}"`);
    expect(read('src/app/[lang]/course/pathway/[slug]/page.tsx')).toContain('<OfferAnswers');
  });

  it('counts finished steps and notes, never answers about faith (P3)', () => {
    const pages = read('src/app/[lang]/course/complete/page.tsx') + read('src/app/[lang]/study/complete/page.tsx') + read('src/components/finish-page.tsx') + read('src/components/offer-answers.tsx');
    expect(pages).not.toMatch(/journey_stage|setStage|conversation_requests/);
  });

  it('lands the last session and the last lesson on their finish pages', () => {
    expect(COURSES.course.finishHref).toBe('/course/complete');
    expect(COURSES.study.finishHref).toBe('/study/complete');
    expect(read('src/app/[lang]/course/[n]/page.tsx')).toContain('finishHref: COURSES.course.finishHref');
    expect(read('src/app/[lang]/study/[n]/page.tsx')).toContain('finishHref: isKind ? `${track.path}#finished` : COURSES.study.finishHref');
  });
});

describe('then and now (F51)', () => {
  it('reads the first impression, or Session 1’s own notes when that is where it was written', () => {
    expect(firstImpression({ [FIRST_IMPRESSION_KEY]: ' Fast and strange. ', 'course:1': 'other' })).toBe('Fast and strange.');
    expect(firstImpression({ 'course:1': 'Written in the notes box.' })).toBe('Written in the notes box.');
    expect(firstImpression({ [FIRST_IMPRESSION_KEY]: '   ' })).toBe('');
    expect(firstImpression({})).toBe('');
  });

  it('names the fixed notes in the notebook instead of showing a raw key', () => {
    expect(describeItem(FIRST_IMPRESSION_KEY, 'es')).toMatchObject({ href: '/course/1#first-impression' });
    expect(describeItem('course:changed', 'en').title).toMatch(/changed/);
    expect(describeItem('study:changed', 'pt').href).toBe('/study/complete');
  });
});

describe('the done state and the phone bar (F148, F149, F157)', () => {
  it('shows the done state for about 650ms before moving on', () => {
    expect(DONE_STATE_MS).toBeGreaterThanOrEqual(600);
    expect(DONE_STATE_MS).toBeLessThanOrEqual(750);
  });

  it('offers "Next step" until the last step, then "Finish"', () => {
    expect(atLastStep({ index: 0, count: 5 })).toBe(false);
    expect(atLastStep({ index: 3, count: 5 })).toBe(false);
    expect(atLastStep({ index: 4, count: 5 })).toBe(true);
    // No steps to walk (or not known yet): the bar finishes, as before.
    expect(atLastStep(null)).toBe(true);
    expect(atLastStep({ index: 0, count: 1 })).toBe(true);
  });

  it('animates the check with transform and opacity only, and not at all under reduced motion', () => {
    const css = read('src/app/globals.css');
    const kf = css.match(/@keyframes done-check \{([^}]*\}[^}]*)\}/)?.[1] ?? '';
    expect(kf).toMatch(/transform/);
    expect(kf.replace(/transform:[^;]*;|opacity:[^;]*;/g, '')).not.toMatch(/[a-z-]+\s*:/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.done-check[^}]*animation: none; transform: none;/);
  });
});
