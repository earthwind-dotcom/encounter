import { describe, expect, it } from 'vitest';
import { addDays, comeBackOn, homeProgress, journeyStates, nextGroupNight, stepWindow } from '@/lib/learner-home';

/** The member home's numbers: rings, journey nodes, and the "this week" dates. */
const totals = { course: 13, study: 19 };

describe('learner home: progress rings', () => {
  it('starts at zero for a new member', () => {
    const p = homeProgress([], totals);
    expect(p.course).toEqual({ done: 0, total: 13, fraction: 0, percent: 0 });
    expect(p.study).toEqual({ done: 0, total: 19, fraction: 0, percent: 0 });
  });
  it('counts one session as 1 of 13', () => {
    const p = homeProgress(['course:1'], totals);
    expect(p.course.done).toBe(1);
    expect(p.course.total).toBe(13);
    expect(p.course.percent).toBe(8);
    expect(p.study.done).toBe(0);
  });
  it('counts each track separately and only real items', () => {
    const p = homeProgress(['course:1', 'course:2', 'study:1', 'study:19', 'course:99', 'course:0', 'practice:lament', 'question:hell', 'study:x'], totals);
    expect(p.course.done).toBe(2);
    expect(p.study.done).toBe(2);
    expect(p.study.percent).toBe(11);
  });
  it('fills to 100% when everything is done', () => {
    const all = Array.from({ length: 13 }, (_, i) => `course:${i + 1}`);
    expect(homeProgress(all, totals).course).toEqual({ done: 13, total: 13, fraction: 1, percent: 100 });
  });
});

describe('learner home: journey nodes', () => {
  const ns = Array.from({ length: 13 }, (_, i) => i + 1);
  it('puts a new member at session 1', () => {
    const s = journeyStates(ns, new Set(), null);
    expect(s[1]).toBe('here');
    expect(s[2]).toBe('ahead');
  });
  it('marks done sessions and follows the Continue card', () => {
    const s = journeyStates(ns, new Set(['course:1', 'course:2']), 5);
    expect([s[1], s[2], s[3], s[5]]).toEqual(['done', 'done', 'ahead', 'here']);
  });
  it('falls back to the first open session when the card points elsewhere or at a done one', () => {
    expect(journeyStates(ns, new Set(['course:1']), null)[2]).toBe('here');
    expect(journeyStates(ns, new Set(['course:1', 'course:4']), 4)[2]).toBe('here');
  });
  it('has no here when the course is finished', () => {
    const s = journeyStates(ns, new Set(ns.map((n) => `course:${n}`)), null);
    expect(Object.values(s).every((v) => v === 'done')).toBe(true);
  });
});

describe('learner home: this week', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('finds the next weekly group night', () => {
    // Started Thursday 2026-12-03.
    expect(nextGroupNight('2026-12-03', '2026-12-10')).toBe('2026-12-10');
    expect(nextGroupNight('2026-12-03', '2026-12-11')).toBe('2026-12-17');
    expect(nextGroupNight('2026-12-24', '2026-12-10')).toBe('2026-12-24');
    expect(nextGroupNight(null, '2026-12-10')).toBeNull();
    // Thirteen weeks on, the group is done.
    expect(nextGroupNight('2026-01-01', '2026-12-10')).toBeNull();
  });
  it('names a day to come back, never one in the past', () => {
    expect(comeBackOn('2026-12-08', null, '2026-12-10')).toBe('2026-12-15');
    expect(comeBackOn('2026-12-01', null, '2026-12-10')).toBeNull();
    expect(comeBackOn(null, null, '2026-12-10')).toBeNull();
    expect(comeBackOn('2026-12-08', '2026-12-17', '2026-12-10')).toBe('2026-12-17');
  });
});

describe('learner home: steps on the Continue card', () => {
  const steps = Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, text: `Step ${i + 1}` }));
  it('starts at step one with nothing ticked when no step is known', () => {
    const w = stepWindow(steps, null);
    expect(w.total).toBe(9);
    expect(w.rows.map((r) => r.index)).toEqual([0, 1, 2, 3, 4]);
    expect(w.rows.every((r) => r.state === 'todo')).toBe(true);
  });
  it('keeps the current step in view, with one before it, and ticks the earlier ones', () => {
    const w = stepWindow(steps, { id: 's4', index: 4 });
    expect(w.rows.map((r) => r.index)).toEqual([3, 4, 5, 6, 7]);
    expect(w.rows.map((r) => r.state)).toEqual(['done', 'here', 'todo', 'todo', 'todo']);
  });
  it('never runs past the end, and finds the step by id first', () => {
    expect(stepWindow(steps, { id: 's8', index: 0 }).rows.map((r) => r.index)).toEqual([4, 5, 6, 7, 8]);
    expect(stepWindow(steps, { id: 'gone', index: 2 }).rows.find((r) => r.state === 'here')?.index).toBe(2);
    expect(stepWindow(steps.slice(0, 3), { id: 's1', index: 1 }).rows.map((r) => r.state)).toEqual(['done', 'here', 'todo']);
  });
});
