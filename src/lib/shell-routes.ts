import { isCurrentPath } from './nav-path';

/**
 * Where a page sits in the app shell (the desktop header and the phone tab bar). Pure, so the
 * header, the tab bar and the tests share it.
 */

/** The lesson pages, which carry their own phone bar (previous, done, next) instead of the tabs. */
export const isReaderRoute = (path: string) => /^\/(course|study)\/\d+\/?$/.test(path);
/** Learn: the two courses and the practices (word study and the notebook live elsewhere). */
export const isLearnRoute = (path: string) => /^\/(course|practices)(\/|$)/.test(path) || /^\/study(\/(\d+|complete))?\/?$/.test(path);
/** Bible: the passage reader / word study and the word families. */
export const isBibleRoute = (path: string) => /^\/study\/(words|families)(\/|$)/.test(path);
const YOU_ROUTES = ['/account', '/study/notebook', '/facilitate', '/signin', '/signup', '/talk', '/forgot'];
/** You: the member's own pages, and the doors in (sign in, create account, talk). */
export const isYouRoute = (path: string) => YOU_ROUTES.some((r) => isCurrentPath(path, r));
