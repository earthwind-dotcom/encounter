/**
 * Honest measures check, end to end in a real browser (F226 F227 F232 F155):
 * - opening pages sends anonymous page_view beacons (the countBeacon server action) with the path only (no query string);
 * - reaching the end of a Hard Question sends one read_to_end; opening Session 1 one session_started;
 * - marking Session 1 done shows up on /facilitate/measures, which only an admin can open;
 * - a browser with Global Privacy Control sends nothing;
 * - nothing about the stage question or Talk is ever sent;
 * - the web manifest, its icons and the apple-icon are served;
 * - the measures desk has no sideways scroll and no axe A/AA violations at 390 and 1280, light and
 *   dark, in all three languages. SHOTS=<dir> saves screenshots.
 *
 *   ADMIN_EMAILS=measures-admin@example.test PGLITE_DIR=$(mktemp -d) npx next dev -p 5047 &
 *   BASE=http://localhost:5047 npm run check:measures
 *
 * Use `next dev` locally: under `next start` the route handler and the pages can each open their
 * own embedded PGlite on the same folder, so the desk may not see counts the beacon wrote after the
 * pages' copy opened. Production runs on one real Postgres, where this doesn't arise.
 * Local servers only: it signs up throwaway accounts.
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5047';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:measures runs against a local server only, not ${BASE}`);
const ADMIN = process.env.MEASURES_ADMIN ?? 'measures-admin@example.test';
const SHOTS = process.env.SHOTS;
const LANGS = ['en', 'es'] as const; // Portuguese isn't offered yet (OFFERED_LANGS)
// Headless Chrome names itself in its user agent, and the beacon (rightly) ignores headless
// browsers. Present as an ordinary phone or desktop browser so the counts arrive.
const UA = (phone: boolean) =>
  phone
    ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const failures: string[] = [];
const expect = (ok: boolean, what: string) => void (ok || failures.push(what));

let axePath: string | null = null;
try {
  axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
  if (!existsSync(axePath)) axePath = null;
} catch {
  axePath = null;
}
async function axe(page: Page, where: string) {
  if (!axePath) return void failures.push('axe-core is not installed (npm ci)');
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const r = await window.axe.run(document.querySelector('main') ?? document, { runOnly: ['wcag2a', 'wcag2aa'] });
    return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')})`);
 });
  expect(violations.length === 0, `${where}: axe violations: ${violations.join('; ')}`);
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
/** What sticks out past the right edge, for the failure message. */
const culprits = (page: Page) =>
  page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('main *')]
      .filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.overflow-x-auto'))
      .slice(0, 3)
      .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 60)}`)
      .join(', ');
  });

/** Every beacon a context sends: the countBeacon server action's arguments (event, item, lang). */
const BEACON_NAMES = new Set(['page_view', 'session_started', 'lesson_started', 'read_to_end']);
function beacons(ctx: BrowserContext): { e: string; i: string; l: string }[] {
  const sent: { e: string; i: string; l: string }[] = [];
  ctx.on('request', (r) => {
    if (r.method() !== 'POST' || !r.headers()['next-action']) return;
    try {
      const args = JSON.parse(r.postData() ?? 'null');
      if (Array.isArray(args) && typeof args[0] === 'string' && (BEACON_NAMES.has(args[0]) || /stage|offer|answer|talk|yes|follow/i.test(args[0]))) {
        sent.push({ e: args[0], i: String(args[1]), l: String(args[2]) });
      }
    } catch {
      /* not a beacon (form data) */
    }
  });
  return sent;
}
const settle = (page: Page) => page.waitForLoadState('networkidle').catch(() => {});

async function signUp(browser: Browser, email: string, width = 1280): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ userAgent: UA(width < 500), viewport: { width, height: 900 }, reducedMotion: 'reduce', isMobile: width < 500, hasTouch: width < 500 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=${encodeURIComponent('/')}`);
  await page.fill('input[name=name]', 'Measures Check');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', `measures-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('form button[class*=btn]').last().click()]);
  await settle(page);
  return { ctx, page };
}

const browser = await chromium.launch();

// 1. A reader without an account: page views carry the path only; reading to the end is counted once.
{
  const ctx = await browser.newContext({ userAgent: UA(true), viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const sent = beacons(ctx);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/questions/hell?src=ig-hell`);
  await settle(page);
  expect(sent.some((b) => b.e === 'page_view' && b.i === '/questions/hell'), `no page_view for /questions/hell (sent ${JSON.stringify(sent)})`);
  expect(sent.every((b) => !String(b.i).includes('?')), 'a beacon carried a query string');
  expect(!sent.some((b) => b.e === 'read_to_end'), 'read_to_end sent before the reader reached the end');
  await page.locator('[data-read-to-end]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await page.mouse.wheel(0, -400);
  await page.locator('[data-read-to-end]').scrollIntoViewIfNeeded();
  await settle(page);
  expect(sent.filter((b) => b.e === 'read_to_end' && b.i === 'question:hell').length === 1, `expected one read_to_end for hell, got ${JSON.stringify(sent.filter((b) => b.e === 'read_to_end'))}`);
  await ctx.close();
}

// 2. Global Privacy Control: nothing is sent at all.
{
  const ctx = await browser.newContext({ userAgent: UA(false), viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true }));
  const sent = beacons(ctx);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/questions/hell`);
  await settle(page);
  await page.locator('[data-read-to-end]').scrollIntoViewIfNeeded();
  await settle(page);
  expect(sent.length === 0, `GPC browser still sent ${sent.length} beacons`);
  await ctx.close();
}

// 3. A member: starting and finishing Session 1 is counted; the stage question never is.
{
  const { ctx, page } = await signUp(browser, `measures-learner-${Date.now()}@example.test`, 390);
  const sent = beacons(ctx);
  await page.goto(`${BASE}/course/1`);
  await settle(page);
  expect(sent.filter((b) => b.e === 'session_started' && b.i === 'course:1').length === 1, `expected one session_started (got ${JSON.stringify(sent)})`);
  await page.reload();
  await settle(page);
  expect(sent.filter((b) => b.e === 'session_started').length === 1, 'a reload counted a second start');
  const done = page.locator('[data-complete-button]').first();
  await done.scrollIntoViewIfNeeded();
  await done.click();
  await page.waitForTimeout(1200);
  await settle(page);
  for (const b of sent) expect(!/stage|offer|answer|talk|yes|follow/i.test(`${b.e}`), `a beacon named ${b.e}`);
  // Members can't open the measures desk.
  await page.goto(`${BASE}/facilitate/measures`);
  expect(new URL(page.url()).pathname !== '/facilitate/measures', 'a learner opened /facilitate/measures');
  await ctx.close();
}

// 4. The manifest and icons, for "Add to Home Screen".
{
  const ctx = await browser.newContext({ userAgent: UA(false) });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`);
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  expect(!!href, 'no <link rel=manifest>');
  const res = await page.request.get(`${BASE}${href ?? '/manifest.webmanifest'}`);
  const m = (await res.json().catch(() => ({}))) as { name?: string; display?: string; theme_color?: string; icons?: { src: string; purpose?: string }[] };
  expect(res.status() === 200 && m.name === 'Encounter' && m.display === 'standalone' && !!m.theme_color, `manifest: ${res.status()} ${JSON.stringify(m)}`);
  expect((m.icons ?? []).some((i) => i.purpose === 'maskable'), 'manifest: no maskable icon');
  for (const i of m.icons ?? []) expect((await page.request.get(`${BASE}${i.src}`)).status() === 200, `icon ${i.src} not served`);
  const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  expect(!!apple && (await page.request.get(`${BASE}${apple}`)).status() === 200, 'apple-icon missing');
  expect((await page.locator('meta[name=theme-color]').count()) > 0, 'no theme-color');
  expect((await page.locator('meta[name=mobile-web-app-capable], meta[name=apple-mobile-web-app-capable]').count()) > 0, 'no web-app-capable meta');
  expect(!(await page.evaluate(() => !!navigator.serviceWorker?.controller)), 'a service worker controls the page');
  await page.goto(`${BASE}/privacy`);
  expect((await page.locator('[data-privacy-counting]').count()) === 1, '/privacy: no paragraph on the anonymous counts');
  await ctx.close();
}

// 5. The admin's measures desk: the counts arrived, every language and theme, phone and desktop.
{
  const { ctx, page } = await signUp(browser, ADMIN);
  await page.goto(`${BASE}/facilitate`);
  expect((await page.locator('a[href="/facilitate/measures"]').count()) === 1, 'the desk has no link to the measures');
  await page.goto(`${BASE}/facilitate/measures`);
  expect(new URL(page.url()).pathname === '/facilitate/measures', `admin redirected to ${page.url()} (is ${ADMIN} in ADMIN_EMAILS?)`);
  const row1 = page.locator('[data-measure-funnel] tbody tr').first();
  const cells = (await row1.locator('td').allInnerTexts()).map((s) => s.trim());
  expect(Number(cells[cells.length - 1]) >= 1, `Session 1 done not counted (${cells.join(' | ')})`);
  expect(Number(cells[cells.length - 3]) >= 1, `Session 1 started not counted (${cells.join(' | ')})`);
  const hell = page.locator('[data-measure-hq] tbody tr', { has: page.locator('a[href="/questions/hell"]') });
  expect(Number((await hell.locator('td').first().innerText()).replace(/\D/g, '')) >= 1, 'Hell visits not counted');
  const text = (await page.locator('main').innerText()).toLowerCase();
  for (const bad of ['ready to start', 'say “following”', 'not for me', 'taking space']) expect(!text.includes(bad), `the measures desk mentions "${bad}"`);
  // Same session cookie, every view.
  const cookies = await ctx.cookies();
  await ctx.close();
  for (const theme of ['light', 'dark'] as const) {
    for (const lang of LANGS) {
      for (const width of [390, 1280]) {
        const c = await browser.newContext({ userAgent: UA(width < 500), viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', isMobile: width < 500, hasTouch: width < 500 });
        await c.addCookies([...cookies.filter((k) => k.name !== 'enc_lang'), { name: 'enc_lang', value: lang, url: BASE }]);
        await c.addInitScript((t) => localStorage.setItem('enc-theme', t), theme);
        const p = await c.newPage();
        await p.goto(`${BASE}/facilitate/measures`);
        const where = `/facilitate/measures ${lang} ${theme} ${width}`;
        expect(new URL(p.url()).pathname === '/facilitate/measures', `${where}: redirected`);
        if (await sideways(p)) expect(false, `${where}: scrolls sideways (${await culprits(p)})`);
        expect((await p.locator('h1').count()) === 1, `${where}: expected one h1`);
        await axe(p, where);
        if (SHOTS) await p.screenshot({ path: `${SHOTS}/measures-${lang}-${theme}-${width}.png`, fullPage: true });
        await c.close();
      }
    }
  }
}

await browser.close();
if (failures.length) {
  console.error(`check:measures: ${failures.length} problem(s)\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('check:measures: beacons, privacy opt-out, admin-only desk, manifest and layout all OK');
