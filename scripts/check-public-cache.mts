/**
 * Public pages cache (F205, src/lib/public-cache.ts), end to end on a production build:
 *
 * - No personal data in cached HTML. A cached page is the same bytes for everyone who can be
 *   served it: a fresh visitor, a visitor carrying other cookies (language, theme), and a signed-in
 *   reader's own browser when the session cookie is absent (what a cache that ignored cookies
 *   would hand them). Those bytes equal the file prerendered at build time, which no request
 *   touched, and they hold neither the reader's name nor their email.
 * - Headers per route type: cached pages carry `public, max-age=0, must-revalidate` plus a
 *   CDN-Cache-Control; the same addresses with the session cookie, and every member, admin,
 *   auth, Talk, You, facilitator and API response, stay private (no-store) with no CDN rule.
 *   The preferred-language redirect stays private with Vary: Cookie, Accept-Language.
 * - Behaviour: /es and /pt render in their language, bare pages in English; a gated lesson is a
 *   noindexed preview for a visitor and the full lesson for a member; the crisis help shows on
 *   /talk; the admin desk refuses a learner; unknown slugs and the twins' own addresses are 404s.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run check:cache
 *
 * Signs up a throwaway account, so it runs against a local server only.
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:cache runs against a local server only, not ${BASE}`);
const NEXT_DIR = path.resolve(process.env.NEXT_DIR ?? '.next');

const failures: string[] = [];
const expect = (ok: boolean, what: string) => {
  if (!ok) failures.push(what);
};

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
async function get(p: string, cookie?: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { 'user-agent': UA, ...extra };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${BASE}${p}`, { headers, redirect: 'manual' });
  return { status: res.status, cc: res.headers.get('cache-control') ?? '', cdn: res.headers.get('cdn-cache-control'), vary: res.headers.get('vary') ?? '', body: await res.text() };
}
const isPublic = (cc: string) => cc === 'public, max-age=0, must-revalidate';
const isPrivate = (cc: string) => /private/.test(cc) && /no-store/.test(cc);

// The cached pages to prove, in each language, with the prerendered file each should equal.
const CACHED: { url: string; file: string }[] = [
  { url: '/', file: 'en.html' },
  { url: '/es', file: 'es.html' },
  { url: '/questions', file: 'en/questions.html' },
  { url: '/questions/hell', file: 'en/questions/hell.html' },
  { url: '/es/questions/hell', file: 'es/questions/hell.html' },
  { url: '/practices/breath-prayer', file: 'en/practices/breath-prayer.html' },
  { url: '/course', file: 'en/course.html' },
  { url: '/course/1', file: 'en/course/1.html' },
  { url: '/course/5', file: 'en/course/5.html' },
  { url: '/es/course/5', file: 'es/course/5.html' },
  { url: '/study', file: 'en/study.html' },
  { url: '/study/3', file: 'en/study/3.html' },
  { url: '/es/study/3', file: 'es/study/3.html' },
  { url: '/study/families', file: 'en/study/families.html' },
  { url: '/library', file: 'en/library.html' },
  { url: '/library/roots/praus', file: 'en/library/roots/praus.html' },
  { url: '/about/method', file: 'en/about/method.html' },
  { url: '/privacy', file: 'en/privacy.html' },
  { url: '/safeguarding', file: 'en/safeguarding.html' },
  { url: '/es/safeguarding', file: 'es/safeguarding.html' },
];
const PRIVATE = ['/you', '/account', '/talk', '/search?q=jesus', '/follow', '/signin', '/signup', '/facilitate', '/facilitate/measures', '/facilitate/learners', '/course/complete', '/study/notebook', '/join/ABCDEF', '/api/search?q=jesus', '/api/notebook/export'];

// A member, signed up through the real form.
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
const stamp = Date.now();
const NAME = `Zebedee Cachecheck ${stamp}`;
const EMAIL = `cache-${stamp}@example.test`;
await page.goto(`${BASE}/signup?next=/`);
await page.fill('input[name=name]', NAME);
await page.fill('input[name=email]', EMAIL);
await page.fill('input[name=password]', `cache-check-${stamp}`);
await page.check('input[name=consent]');
await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('form button[class*=btn]').last().click()]);
// Visit a few pages so the browser picks up whatever else it would carry (language, theme...).
await page.goto(`${BASE}/questions/hell`);
await page.evaluate(() => localStorage.setItem('enc-theme', 'dark'));
const jar = await ctx.cookies(BASE);
const session = jar.find((c) => c.name === 'enc_session');
expect(!!session, 'sign-up: no session cookie');
const member = jar.map((c) => `${c.name}=${c.value}`).join('; ');
const memberWithoutSession = jar.filter((c) => c.name !== 'enc_session').map((c) => `${c.name}=${c.value}`).join('; ');
await browser.close();

const personal = (html: string) => html.includes(NAME) || html.includes(EMAIL) || html.includes(String(stamp));

for (const { url, file } of CACHED) {
  const fresh = await get(url);
  const again = await get(url);
  const other = await get(url, 'enc_lang=en; enc-theme=dark; enc_opt=1');
  const memberSansSession = await get(url, memberWithoutSession || undefined);
  expect(fresh.status === 200, `${url}: visitor got ${fresh.status}`);
  expect(isPublic(fresh.cc), `${url}: visitor Cache-Control should be public, got "${fresh.cc}"`);
  expect(/max-age=\d+, stale-while-revalidate=\d+/.test(fresh.cdn ?? ''), `${url}: visitor should get a CDN-Cache-Control, got "${fresh.cdn}"`);
  expect(fresh.body === again.body, `${url}: two visitor responses differ`);
  expect(fresh.body === other.body, `${url}: a visitor with other cookies got different HTML`);
  expect(fresh.body === memberSansSession.body, `${url}: the member's browser without the session cookie got different HTML`);
  expect(!personal(fresh.body), `${url}: cached HTML holds the member's name or email`);
  const prerendered = path.join(NEXT_DIR, 'server/app', file);
  if (existsSync(prerendered)) expect(readFileSync(prerendered, 'utf8') === fresh.body, `${url}: response differs from the build's prerendered ${file}`);
  else failures.push(`${url}: no prerendered ${file} in ${NEXT_DIR} (is the page still static?)`);

  const signedIn = await get(url, member);
  expect(signedIn.status === 200, `${url}: member got ${signedIn.status}`);
  expect(isPrivate(signedIn.cc), `${url}: member Cache-Control should be private no-store, got "${signedIn.cc}"`);
  expect(signedIn.cdn === null, `${url}: member response carries a CDN rule`);
  expect(signedIn.body.includes(NAME), `${url}: the member's page should show their name in the header`);
}

// Language from the URL.
const lang = (html: string) => /<html lang="([^"]+)"/.exec(html)?.[1];
expect(lang((await get('/questions/hell')).body) === 'en', '/questions/hell should be English');
expect(lang((await get('/es/questions/hell')).body) === 'es-MX', '/es/questions/hell should be Spanish');
// Portuguese isn't offered yet (src/lib/i18n.ts OFFERED_LANGS): its addresses go to the English page.
const pt = await fetch(`${BASE}/pt/questions/hell`, { headers: { 'user-agent': UA }, redirect: 'manual' });
expect(pt.status === 307 && new URL(pt.headers.get('location') ?? '', BASE).pathname === '/questions/hell', `/pt/questions/hell should go to /questions/hell (got ${pt.status} ${pt.headers.get('location')})`);
expect(lang((await get('/es/questions/hell', member)).body) === 'es-MX', 'member /es/questions/hell should be Spanish');

// The preferred-language redirect: unchanged, private.
const redirect = await get('/questions/hell', 'enc_lang=es');
expect(redirect.status === 307, `bare page with a Spanish preference: expected 307, got ${redirect.status}`);
expect(redirect.cc === 'private, no-store' && redirect.vary === 'Cookie, Accept-Language', `language redirect headers: "${redirect.cc}" / "${redirect.vary}"`);
expect(redirect.cdn === null, 'language redirect carries a CDN rule');

// Private pages and APIs, both ways.
for (const p of PRIVATE) {
  for (const [who, cookie] of [['visitor', undefined], ['member', member]] as const) {
    const r = await get(p, cookie);
    expect(isPrivate(r.cc) || (r.status >= 300 && r.status < 400 && /private|no-store/.test(r.cc)) || (p.startsWith('/api/') && /private|no-store/.test(r.cc)) || (r.status === 401 && !/public/.test(r.cc)), `${who} ${p}: expected private, got ${r.status} "${r.cc}"`);
    expect(r.cdn === null, `${who} ${p}: carries a CDN rule`);
  }
}

// Gates still hold.
const gatedOut = (await get('/course/5')).body;
const gatedIn = (await get('/course/5', member)).body;
expect(/<meta name="robots" content="noindex/.test(gatedOut), 'visitor /course/5 should be the noindexed preview');
expect(!/<meta name="robots" content="noindex/.test(gatedIn), 'member /course/5 should be the full session');
expect(gatedIn.length > gatedOut.length, 'member /course/5 should carry more than the preview');
const talk = (await get('/talk')).body;
expect(/data-crisis-help/.test(talk), '/talk should show the crisis help');
const desk = await get('/facilitate/measures', member);
expect(desk.status >= 300 || !desk.body.includes('data-measures'), 'a learner should not get the admin desk');

// 404s, including the twins' own addresses.
for (const p of ['/questions/no-such-question', '/es/course/99', '/signed-in/questions/hell', '/signed-in']) {
  const r = await get(p, member);
  expect(r.status === 404, `${p}: expected 404, got ${r.status}`);
  expect(/<h1[^>]*>[^<]*(isn’t here|no está aquí)/.test(r.body), `${p}: the 404 heading should be drawn on the server`);
  expect(!isPublic(r.cc), `${p}: a 404 must not be public`);
}

if (failures.length) {
  console.error(`check:cache: ${failures.length} problem(s)\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`check:cache: ${CACHED.length} cached pages byte-identical for every visitor and free of personal data; ${PRIVATE.length} private routes private both ways; gates, languages and 404s hold.`);
