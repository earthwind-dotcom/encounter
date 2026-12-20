import { isCurrentPath } from './nav-path';

/**
 * Where a page sits in the app shell (the desktop header and the phone tab bar). Pure, so the
 * header, the tab bar and the tests share it.
 */

/** The lesson pages, which carry their own phone bar (previous, done, next) instead of the tabs. */
export const isReaderRoute = (path: string) => /^\/(course|study)\/\d+\/?$/.test(path);
/** Learn: the two courses, the practices and After the yes (word study and the notebook live elsewhere). */
export const isLearnRoute = (path: string) => /^\/(course|practices|follow)(\/|$)/.test(path) || /^\/study(\/(\d+|complete))?\/?$/.test(path);
/** Bible: the passage reader / word study and the word families. */
export const isBibleRoute = (path: string) => /^\/study\/(words|families)(\/|$)/.test(path);
const YOU_ROUTES = ['/you', '/account', '/study/notebook', '/facilitate', '/groups', '/signin', '/signup', '/talk', '/forgot'];
/** You: the member's own pages, and the doors in (sign in, create account, talk). */
export const isYouRoute = (path: string) => YOU_ROUTES.some((r) => isCurrentPath(path, r));

/** The doors in, where "come back here after signing up" makes no sense. */
const AUTH_ROUTES = ['/signin', '/signup', '/forgot', '/reset'];
/**
 * Where "Create free account" sends a visitor back to: the page they were reading, so someone moved
 * by a Hard Question lands on it again, not in Session 1 (F168). Session 1 from the doors in.
 */
export const signupNext = (path: string | null | undefined): string =>
  !path || !path.startsWith('/') || path.startsWith('//') || AUTH_ROUTES.some((r) => isCurrentPath(path, r)) ? '/course/1' : path;
