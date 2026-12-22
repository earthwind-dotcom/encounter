import { describe, expect, it } from 'vitest';
import { isSamePageTop } from '@/components/same-page-top';

const at = (path: string, search = '') => ({ origin: 'https://encounter.test', pathname: path, search });

describe('a link to the page you are on goes back to the top (logo on home, 2026-12-21)', () => {
  it('the logo on the home page', () => {
    expect(isSamePageTop('/', at('/'))).toBe(true);
    expect(isSamePageTop('/es', at('/es'))).toBe(true);
    expect(isSamePageTop('/es/', at('/es'))).toBe(true);
  });
  it('leaves other pages, other queries and #anchors to the router', () => {
    expect(isSamePageTop('/', at('/course'))).toBe(false);
    expect(isSamePageTop('/es', at('/'))).toBe(false);
    expect(isSamePageTop('/#doors', at('/'))).toBe(false);
    expect(isSamePageTop('/search?q=a', at('/search', '?q=b'))).toBe(false);
    expect(isSamePageTop('https://elsewhere.test/', at('/'))).toBe(false);
  });
});
