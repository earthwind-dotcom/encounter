/**
 * End-to-end check of the member home (the learner dashboard): a new member sees 0 of 13 and
 * Session 1 as "here"; after finishing Session 1 through the lesson's own button, the home shows
 * 1/13 and Session 1's node on the journey map as done.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run e2e:home
 *
 * Signs up a throwaway account, so it runs against a local server only.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`e2e:home runs against a local server only, not ${BASE}`);

const fail = (msg: string): never => {
  console.error(`e2e:home failed: ${msg}`);
  process.exit(1);
};

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();

await page.goto(`${BASE}/signup?next=/`);
await page.fill('input[name=name]', 'Home Check');
await page.fill('input[name=email]', `home-${Date.now()}@example.test`);
await page.fill('input[name=password]', `home-check-${Date.now()}`);
await page.check('input[name=consent]');
await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('form button[class*=btn]').last().click()]);

const ring = page.locator('#progress-h + div a[href="/course"]');
const node1 = page.locator('.journey-map ol.lg\\:flex li[data-session="1"]');
if ((await ring.innerText()).replace(/\s+/g, '').indexOf('0/13') < 0) fail(`new member ring reads "${await ring.innerText()}"`);
if ((await node1.getAttribute('data-state')) !== 'here') fail('Session 1 is not "here" for a new member');

// Finish Session 1 the way a reader does: the button at the end of the session.
await page.goto(`${BASE}/course/1`);
const end = page.locator('section[aria-label^="End of session"]');
await end.scrollIntoViewIfNeeded();
await Promise.all([page.waitForURL((u) => u.pathname === '/course/2'), end.getByRole('button', { name: /Done, next session/ }).click()]);

await page.goto(`${BASE}/`);
const text = (await ring.innerText()).replace(/\s+/g, '');
if (!text.includes('1/13')) fail(`after Session 1 the ring reads "${text}"`);
if (!(await ring.innerText()).includes('1 of 13')) fail('the ring has no text equivalent');
if ((await node1.getAttribute('data-state')) !== 'done') fail('Session 1 is not done on the journey map');
const label = await node1.locator('a').getAttribute('aria-label');
if (!label?.endsWith(', done')) fail(`Session 1's node says "${label}"`);
if ((await page.locator('.journey-map ol.lg\\:flex li[data-session="2"]').getAttribute('data-state')) !== 'here') fail('Session 2 is not "here"');

// The Continue card lists the next session's steps, each linking into it.
const stepLinks = page.locator('nav[aria-labelledby="steps-h"] a');
const nSteps = await stepLinks.count();
if (nSteps < 1 || nSteps > 5) fail(`the Continue card lists ${nSteps} steps`);
if (!(await stepLinks.first().getAttribute('href'))?.startsWith('/course/2#')) fail('step links do not point into Session 2');

await browser.close();
console.log('e2e:home passed: 0/13 for a new member, 1/13 and Session 1 done after finishing it.');
