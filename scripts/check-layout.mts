/**
 * Layout check: no page scrolls sideways on a phone. Opens every main route at 320 and 390px wide,
 * signed out and signed in, and fails if the document is wider than the screen, naming the widest
 * elements so the cause is easy to find. Then the signed-in home page's arc: its words stay on one line each and clear of the
 * session numbers at 360px, at the last session, with a long name, with text at 125%, and with all thirteen sessions done.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run check:layout
 *
 * Signs up a throwaway account on whatever database the server uses, so run it against a local
 * server only, started with ADMIN_EMAILS including a11y-admin@example.test, who starts a group so its forum can be
 * opened (BASE defaults to http://localhost:3417 and anything else is refused).
 */
import { chromium, type Page } from 'playwright';
import { joinGroup, makeGroup, replyTo, report, signInAdmin, startThread } from './forum-fixture.mts';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:layout runs against a local server only, not ${BASE}`);

const PUBLIC = ['/', '/questions', '/questions/bible-changed', '/questions/trinity', '/questions/us-and-them', '/course', '/course/pathway/offer', '/follow', '/follow/rhythm', '/follow/threshold', '/follow/first-weeks/creed', '/follow/first-weeks/doubt-after-yes', '/study', '/study/law', '/study/prophecy', '/study/20', '/practices', '/practices/lament', '/study/families', '/study/families/compassion', '/study/families/righteous', '/library', '/about', '/about/what', '/talk', '/signup', '/signin', '/forgot', '/privacy', '/safeguarding', '/join/ABC234', '/does-not-exist'];
const MEMBER = ['/', '/you', '/account', '/questions/bible-changed', '/course/1', '/course/4', '/course/5', '/course/10', '/facilitate/gospel-plainly', '/facilitate/group-kit', '/facilitate/group-kit/run-sheet', '/facilitate/pathway/overview', '/study', '/study/3', '/study/8', '/practices/read-mark', '/study/notebook', '/study/words?ref=Psalm%2023', '/library/reflections', '/library/reflections/meek', '/library/roots', '/facilitate', '/search?q=forgive'];
const WIDTHS = [320, 390];

async function overflow(page: Page) {
  return page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    if (sw <= W) return null;
    const leaves = [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((e) => e.getBoundingClientRect().right > W + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('.dawn'))
      .filter((e) => ![...e.children].some((c) => c.getBoundingClientRect().right > W + 1))
      .slice(0, 3)
      .map((e) => `<${e.tagName.toLowerCase()} class="${String(e.className).slice(0, 70)}">`);
    return { sw, W, leaves };
  });
}

/** The words inside the arc against its numbers and the sun: what touches, wraps or is cut off. */
async function arc(page: Page) {
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  await page.locator('.ld[data-live]').waitFor({ state: 'attached' });
  const look = () =>
    page.evaluate(() => {
      const out: string[] = [];
      const words = ['.ld-arc-in h1', '.ld-now', '.ld-state'].map((q) => document.querySelector<HTMLElement>(q)!);
      // The ink itself: a box is as wide as its column, the words in it are not. A very long name may end in an ellipsis, where its box does.
      const ink = (e: Element) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        const { left, right, top, bottom, height } = r.getBoundingClientRect();
        const cut = getComputedStyle(e).textOverflow === 'ellipsis' ? e.getBoundingClientRect() : { left, right };
        return { left: Math.max(left, cut.left), right: Math.min(right, cut.right), top, bottom, height };
      };
      const nav = document.querySelector('header')!.getBoundingClientRect();
      for (const w of words) {
        const a = ink(w);
        const name = `"${w.textContent!.trim()}"`;
        if (a.height > parseFloat(getComputedStyle(w).fontSize) * 1.9) out.push(`${name} wraps`);
        if (a.left < 0 || a.right > innerWidth) out.push(`${name} runs off the screen`);
        if (a.top < nav.bottom - 2 && scrollY < 2) out.push(`${name} lies under the top bar`);
        for (const n of document.querySelectorAll<HTMLElement>('.ld-marks li span, .ld-bead')) {
          const b = n.classList.contains('ld-bead') ? n.getBoundingClientRect() : ink(n);
          const pad = n.classList.contains('ld-bead') ? -4 : 2;
          if (a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad) out.push(`${name} touches ${n.classList.contains('ld-bead') ? 'the sun' : `number ${n.textContent}`}`);
        }
      }
      return out;
    });
  await page.waitForTimeout(2200);
  const at = (await look()).map((x) => `as it opens: ${x}`);
  await page.locator('.ld-bead').focus();
  await page.keyboard.press('End');
  await page.waitForTimeout(1500);
  return [...at, ...(await look()).map((x) => `at session 13: ${x}`)];
}
const LONG_NAME = 'Maximiliana-Guadalupe Hernandez-Villavicencio';
/** A person's own larger text, as the browser's setting gives it. */
const larger = (page: Page) => page.addInitScript(() => {
  const big = () => document.documentElement.style.setProperty('font-size', '125%');
  if (document.documentElement) big();
  addEventListener('DOMContentLoaded', big);
});

const browser = await chromium.launch();
const failures: string[] = [];
// A group with a conversation in it, for the forum's screens. Long words and addresses are what push a page sideways.
const LONG = 'https://example.org/' + 'averylongaddress'.repeat(8) + ' ' + 'x'.repeat(200);
const adminPage = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' })).newPage();
if (!(await signInAdmin(adminPage, BASE))) throw new Error('check:layout: start the server with ADMIN_EMAILS=a11y-admin@example.test');
const group = await makeGroup(adminPage, BASE, `Layout group ${Date.now().toString(36)}`);
const thread = await startThread(adminPage, BASE, group.id, 'W'.repeat(110), LONG, 3);
const FORUM = [`/groups/${group.id}`, `/groups/${group.id}/new`, `/groups/${group.id}/${thread}`, `/groups/${group.id}/leave`, '/groups/posts', '/you', '/account'];
for (const width of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const visit = async (who: string, path: string) => {
    await page.goto(BASE + path, { waitUntil: 'load' });
    await page.waitForTimeout(200);
    const o = await overflow(page);
    if (o) failures.push(`${width}px ${who} ${path}: page is ${o.sw}px wide\n      ${o.leaves.join('\n      ')}`);
  };
  for (const p of PUBLIC) await visit('signed out', p);
  // A fresh account for this run, on the local database.
  await page.goto(`${BASE}/signup?next=/account`);
  await page.fill('input[name=name]', 'Layout Check');
  await page.fill('input[name=email]', `layout-${width}-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `layout-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/account'), page.locator('form button[class*=btn]').last().click()]);
  for (const p of MEMBER) await visit('signed in', p);
  await joinGroup(page, BASE, group.code);
  await replyTo(page, BASE, group.id, thread, LONG);
  await report(page, BASE, group.id, thread, 'other', LONG);
  for (const p of FORUM) await visit('in a group', p);
  await adminPage.setViewportSize({ width, height: 800 });
  await adminPage.goto(`${BASE}/facilitate/forum-reports`);
  const o = await overflow(adminPage);
  if (o) failures.push(`${width}px admin /facilitate/forum-reports: page is ${o.sw}px wide\n      ${o.leaves.join('\n      ')}`);
  await ctx.close();
}
// The arc, for a short name and a long one. The long one then finishes every session.
let arcs = 0;
for (const name of ['Layout Check', LONG_NAME]) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=/`);
  await page.fill('input[name=name]', name);
  await page.fill('input[name=email]', `arc-${name.length}-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `layout-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('form button[class*=btn]').last().click()]);
  const state = await ctx.storageState();
  const all = async (what: string) => {
    for (const width of [320, 360, 390, 820, 1440])
      for (const big of [false, true]) {
        const c = await browser.newContext({ viewport: { width, height: width > 800 ? 900 : 780 }, isMobile: width < 800, hasTouch: width < 800, storageState: state, locale: 'en-US' });
        const p = await c.newPage();
        if (big) await larger(p);
        for (const x of await arc(p)) failures.push(`${width}px${big ? ', 125% text' : ''}, ${what}, ${x}`);
        const o = await overflow(p);
        if (o) failures.push(`${width}px${big ? ', 125% text' : ''}, ${what}: home is ${o.sw}px wide\n      ${o.leaves.join('\n      ')}`);
        arcs++;
        await c.close();
      }
  };
  await all(name === LONG_NAME ? 'a long name' : 'a short name');
  if (name === LONG_NAME) {
    for (let n = 1; n <= 13; n++) {
      await page.goto(`${BASE}/course/${n}`);
      await page.waitForTimeout(500);
      const from = page.url();
      await page.locator('section[aria-label^="End of"]').getByRole('button').first().click();
      await page.waitForURL((u) => u.href !== from);
    }
    await page.goto(`${BASE}/`);
    const big = (await page.locator('.ld-now').textContent())?.trim();
    if (big !== 'All thirteen') failures.push(`all thirteen done, and the arc says "${big}"`);
    await all('all thirteen done');
  }
  await ctx.close();
}
await browser.close();

if (failures.length) {
  console.error(`Layout problems:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`Layout OK: ${(PUBLIC.length + MEMBER.length + FORUM.length + 1) * WIDTHS.length} page views fit at ${WIDTHS.join(' and ')}px, and the arc's words are clear of its numbers in ${arcs} views.`);
