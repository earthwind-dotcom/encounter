/**
 * Layout check: no page scrolls sideways on a phone. Opens every main route at 320 and 390px wide,
 * signed out and signed in, and fails if the document is wider than the screen, naming the widest
 * elements so the cause is easy to find.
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
await browser.close();

if (failures.length) {
  console.error(`Pages wider than a phone screen:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`Layout OK: ${(PUBLIC.length + MEMBER.length + FORUM.length + 1) * WIDTHS.length} page views fit at ${WIDTHS.join(' and ')}px.`);
