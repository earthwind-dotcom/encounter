import { describe, expect, it } from 'vitest';
import { canOpen, gateFor, isPublic, safeNext, signupHref, unlockCopy } from '@/lib/access';
import { GROUP_PATHWAY_SLUGS, MOVED, movedTo, pathwayHref } from '@/lib/routes';

describe('the account gate', () => {
  it('opens the front door to anyone', () => {
    for (const p of [
      '/', '/questions', '/questions/did-jesus-exist', '/course', '/course/1', '/study', '/study/1',
      '/library', '/library/reflections', '/library/roots/', '/course/pathway/offer', '/search', '/search?q=paul',
      '/about', '/about/method', '/talk', '/privacy', '/safeguarding', '/signup', '/signin',
    ]) expect(isPublic(p), p).toBe(true);
  });

  it('keeps the depth behind a free account', () => {
    expect(gateFor('/course/2')).toEqual({ kind: 'session', n: 2 });
    expect(gateFor('/course/13')).toEqual({ kind: 'session', n: 13 });
    expect(gateFor('/study/2')).toEqual({ kind: 'lesson', n: 2 });
    expect(gateFor('/study/14?x=1#notebook')).toEqual({ kind: 'lesson', n: 14 });
    expect(gateFor('/library/reflections/meek')).toEqual({ kind: 'library', section: 'reflections', slug: 'meek' });
    expect(gateFor('/course/pathway/stage0')).toEqual({ kind: 'pathway', slug: 'stage0' });
    expect(gateFor('/study/notebook')).toEqual({ kind: 'notebook' });
    expect(gateFor('/study/words')).toEqual({ kind: 'words' });
    expect(gateFor('/course/gospel-plainly')?.kind).toBe('members');
    expect(gateFor('/facilitate/pathway/stage0')).toEqual({ kind: 'pathway', slug: 'stage0' });
    expect(gateFor('/facilitate/pathway/overview')?.kind).toBe('pathway');
    expect(gateFor('/facilitate/gospel-plainly')?.kind).toBe('members');
    expect(gateFor('/facilitate/group-kit')?.kind).toBe('members');
  });

  it('lets members open everything', () => {
    expect(canOpen('/course/7', true)).toBe(true);
    expect(canOpen('/course/7', false)).toBe(false);
    expect(canOpen('/course/1', false)).toBe(true);
  });
});

describe('next', () => {
  it('only points back into the site', () => {
    expect(safeNext('/course/4')).toBe('/course/4');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('/\\evil.example')).toBe('/');
    expect(safeNext(undefined, '/')).toBe('/');
  });
  it('keeps the search query', () => {
    expect(signupHref('/search?q=paul')).toBe('/signup?next=%2Fsearch%3Fq%3Dpaul');
  });
});

describe('what sign-up names', () => {
  it('names the session, lesson or Library it unlocks, with a way back', () => {
    expect(unlockCopy('/course/4', 'en')).toEqual({ heading: 'Session 4 is free with an account', back: { href: '/course/4', label: 'Back to Session 4' } });
    expect(unlockCopy('/study/3', 'es')?.heading).toBe('Lección 3 es gratis con una cuenta');
    expect(unlockCopy('/library', 'en')?.heading).toBe('The Library is free with an account');
    expect(unlockCopy('/library/roots/agape', 'en', 'Agape')?.back).toEqual({ href: '/library/roots/agape', label: 'Back to “Agape”' });
    expect(unlockCopy('/search?q=paul', 'en')?.back?.href).toBe('/search?q=paul');
  });
  it('says nothing special without a destination', () => {
    expect(unlockCopy(null, 'en')).toBeNull();
    expect(unlockCopy('/account', 'en')).toBeNull();
  });
});

describe('how the group version works (the pathway, moved)', () => {
  it('sends every old pathway address to /facilitate/pathway, permanently', () => {
    for (const slug of GROUP_PATHWAY_SLUGS) expect(movedTo(`/course/pathway/${slug}`)).toBe(`/facilitate/pathway/${slug}`);
    expect(movedTo('/course/pathway/stage2/')).toBe('/facilitate/pathway/stage2');
    expect(movedTo('/course/gospel-plainly')).toBe('/facilitate/gospel-plainly');
    expect(MOVED.every((r) => r.permanent)).toBe(true);
  });
  it('keeps "In plain words" public where it was', () => {
    expect(movedTo('/course/pathway/offer')).toBeNull();
    expect(pathwayHref('offer')).toBe('/course/pathway/offer');
    expect(isPublic(pathwayHref('offer'))).toBe(true);
    expect(pathwayHref('stage3')).toBe('/facilitate/pathway/stage3');
  });
  it('names the group version on the sign-up page', () => {
    expect(unlockCopy('/facilitate/pathway/stage1', 'en')?.heading).toBe('How the group version works: free with an account');
  });
});

