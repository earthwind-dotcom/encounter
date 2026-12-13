import 'server-only';
import { KIND_TRACKS } from './study-tracks';
import { getAboutPages, getLibrary, getQuestions, getSessions } from './content';
import { getFirstWeeks } from './follow';
import { getPractices } from './practices';
import { getLessons } from './study';
import { getFamilies } from './word-families';
import { PUBLIC_PATHWAY_SLUG } from './routes';

/**
 * The public content routes and the only params each one has: the single list behind every
 * page's generateStaticParams (with dynamicParams = false) and behind the proxy's 404 check.
 *
 * Why the proxy needs it: in Next 16, a page that calls notFound() before anything streams gets a
 * 404 status but an empty HTML shell (<html id="__next_error__">); the not-found UI is drawn only
 * once JavaScript runs (app-render.js, getErrorRSCPayload). A URL that matches no route at all is
 * rendered on the server in full. So src/proxy.ts sends an unknown slug down that path instead
 * (src/lib/not-found-route.ts), and readers without JavaScript and crawlers see the 404 page.
 */

type Params = Record<string, string>;
type Route = {
  /** The dynamic page, for errors and tests. */
  page: string;
  /** Matches the path; the groups are the params in order. */
  re: RegExp;
  params: () => Params[];
};

/** The library sections that have a public page. */
export const LIBRARY_ROUTE_SECTIONS = ['reflections', 'roots', 'provenance', 'wonder'] as const;

export const KNOWN = {
  about: { page: '/about/[slug]', re: /^\/about\/([^/]+)$/, params: () => getAboutPages().map((a) => ({ slug: a.slug })) },
  course: { page: '/course/[n]', re: /^\/course\/([^/]+)$/, params: () => getSessions().map((s) => ({ n: String(s.n) })) },
  pathway: { page: '/course/pathway/[slug]', re: /^\/course\/pathway\/([^/]+)$/, params: () => [{ slug: PUBLIC_PATHWAY_SLUG }] },
  firstWeeks: { page: '/follow/first-weeks/[slug]', re: /^\/follow\/first-weeks\/([^/]+)$/, params: () => getFirstWeeks('en').map((p) => ({ slug: p.slug })) },
  librarySection: { page: '/library/[section]', re: /^\/library\/([^/]+)$/, params: () => LIBRARY_ROUTE_SECTIONS.map((section) => ({ section })) },
  libraryArticle: {
    page: '/library/[section]/[slug]',
    re: /^\/library\/([^/]+)\/([^/]+)$/,
    params: () => {
      const lib = getLibrary();
      return LIBRARY_ROUTE_SECTIONS.flatMap((section) => lib[section].articles.map((a) => ({ section, slug: a.slug })));
    },
  },
  practices: { page: '/practices/[slug]', re: /^\/practices\/([^/]+)$/, params: () => getPractices('en').map((p) => ({ slug: p.slug })) },
  questions: { page: '/questions/[slug]', re: /^\/questions\/([^/]+)$/, params: () => getQuestions('en').map((q) => ({ slug: q.slug })) },
  lessons: { page: '/study/[n]', re: /^\/study\/([^/]+)$/, params: () => [...getLessons().map((l) => ({ n: String(l.n) })), ...KIND_TRACKS.map((k) => ({ n: k }))] },
  families: { page: '/study/families/[slug]', re: /^\/study\/families\/([^/]+)$/, params: () => getFamilies('en').map((f) => ({ slug: f.slug })) },
} satisfies Record<string, Route>;

/**
 * Static pages that sit beside a dynamic segment and so also match its pattern. Next routes them
 * to their own page, never to the dynamic one. tests/not-found.test.ts fails if a page is added
 * beside one of the routes above and not listed here.
 */
export const STATIC_SIBLINGS = new Set(['/course/complete', '/study/complete', '/study/families', '/study/notebook', '/study/words']);

// The content ships with the build and never changes while the server runs, so each route's list
// is read once. (React's cache() does nothing outside a render, which is where the proxy runs.)
const lists = new Map<string, Set<string>>();
const known = (key: keyof typeof KNOWN): Set<string> => {
  let set = lists.get(key);
  if (!set) {
    set = new Set(KNOWN[key].params().map((p) => Object.values(p).join('/')));
    lists.set(key, set);
  }
  return set;
};

/**
 * For a path on a public content route: 'known' if that page exists, 'missing' if the route would
 * call notFound(). null when the path is not on one of these routes (or is a static sibling), so
 * the caller leaves it alone.
 */
export function contentPathStatus(pathname: string): 'known' | 'missing' | null {
  if (STATIC_SIBLINGS.has(pathname)) return null;
  // The longest pattern first, so /course/pathway/x is the pathway route, not a course session.
  for (const key of ['pathway', 'libraryArticle', 'families', 'firstWeeks', 'about', 'course', 'librarySection', 'practices', 'questions', 'lessons'] as const) {
    const m = KNOWN[key].re.exec(pathname);
    if (!m) continue;
    let value: string;
    try {
      value = m.slice(1).map((s) => decodeURIComponent(s)).join('/');
    } catch {
      return 'missing'; // a broken %-escape is no page of ours
    }
    return known(key).has(value) ? 'known' : 'missing';
  }
  return null;
}
