/**
 * End-to-end check of the course paths (/course and /study):
 * - a visitor sees plain numbered stops, one Begin (on Session 1, which is open), and a "free
 *   account" marker on the gated stops, said in words for screen readers;
 * - a member who has finished Sessions 1 and 2 (through the lessons' own buttons) sees stops 1-2
 *   as done, 3 as "here" (opened wide with the one Continue), 4 as "up next", "2 of 4 done" on
 *   Part A, and a finish card linking to /course/complete;
 * - /study shows On Its Own Terms for a member with Lesson 1 here and a finish card to /study/complete;
 *   /study/law shows its own four lessons, locked for a new learner;
 * - axe (axe-core, a devDependency) finds no WCAG A/AA violations on the paths.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run e2e:path
 *
 * Signs up a throwaway account, so it runs against a local server only.
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { chromium, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`e2e:path runs against a local server only, not ${BASE}`);

const failures: string[] = [];
const expect = (ok: boolean, what: string) => {
  if (!ok) failures.push(what);
};

let axePath: string | null = null;
try {
  axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
  if (!existsSync(axePath)) axePath = null;
} catch {
  axePath = null;
}

let axeRuns = 0;
async function axe(page: Page, where: string) {
  if (!axePath) return void failures.push('axe-core is not installed (npm ci)');
  axeRuns++;
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const r = await window.axe.run(document.querySelector('.course-path')?.closest('.shell') ?? document, { runOnly: ['wcag2a', 'wcag2aa'] });
    return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')})`);
  });
  expect(violations.length === 0, `${where}: axe violations: ${violations.join('; ')}`);
}

const stop = (page: Page, n: number) => page.locator(`.course-path li[data-stop="${n}"]`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();

// Visitor.
await page.goto(`${BASE}/course`);
const begins = page.locator('.course-path a.btn');
expect((await begins.count()) === 1, `visitor /course: expected one button on the path, found ${await begins.count()}`);
expect((await begins.first().innerText()).trim().startsWith('Begin'), 'visitor /course: the path button should say Begin');
expect((await begins.first().getAttribute('href')) === '/course/1', 'visitor /course: Begin should open Session 1');
// One on the cover, the first thing in view, and one at its own stop further down; both open the same session.
const begin = await page.getByRole('link', { name: /^Begin/ }).evaluateAll((els) => els.map((e) => e.getAttribute('href')));
expect(begin.length === 2 && begin.every((h) => h === '/course/1'), `visitor /course: Begin on the cover and at Session 1 only (got ${begin.join(', ')})`);
expect((await stop(page, 1).getAttribute('data-state')) === 'here', 'visitor /course: Session 1 should be the open stop');
expect((await stop(page, 2).getAttribute('data-state')) === 'locked', 'visitor /course: Session 2 should be marked as needing an account');
expect((await stop(page, 2).locator('a').innerText()).includes('Free account'), 'visitor /course: the first gated stop should say "Free account"');
expect(/opens with a free account/.test((await stop(page, 5).locator('a').textContent()) ?? ''), 'visitor /course: gated stops should say so to screen readers');
expect((await page.locator('.course-path li[data-state="done"]').count()) === 0, 'visitor /course: no stop should be done');
await axe(page, 'visitor /course');

// Member: sign up, then finish Sessions 1 and 2 the way a reader does.
await page.goto(`${BASE}/signup?next=/`);
await page.fill('input[name=name]', 'Path Check');
await page.fill('input[name=email]', `path-${Date.now()}@example.test`);
await page.fill('input[name=password]', `path-check-${Date.now()}`);
await page.check('input[name=consent]');
await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('form button[class*=btn]').last().click()]);
for (const n of [1, 2]) {
  await page.goto(`${BASE}/course/${n}`);
  const end = page.locator('section[aria-label^="End of session"]');
  await end.scrollIntoViewIfNeeded();
  await Promise.all([page.waitForURL((u) => u.pathname === `/course/${n + 1}`), end.getByRole('button', { name: /Done, next session/ }).click()]);
}

await page.goto(`${BASE}/course`);
expect((await stop(page, 1).getAttribute('data-state')) === 'done', 'member /course: Session 1 should be done');
expect((await stop(page, 2).getAttribute('data-state')) === 'done', 'member /course: Session 2 should be done');
expect((await stop(page, 3).getAttribute('data-state')) === 'here', 'member /course: Session 3 should be "here"');
expect((await stop(page, 4).getAttribute('data-state')) === 'next', 'member /course: Session 4 should be "up next"');
expect((await stop(page, 5).getAttribute('data-state')) === 'ahead', 'member /course: Session 5 should be ahead');
expect(((await stop(page, 1).textContent()) ?? '').includes('Done'), 'member /course: a done stop says "Done" in words');
expect(((await stop(page, 3).textContent()) ?? '').includes('You are here'), 'member /course: the here stop says "You are here" in words');
expect(((await stop(page, 4).textContent()) ?? '').includes('Up next'), 'member /course: the next stop says "Up next" in words');
const cont = page.locator('.course-path a.btn');
expect((await cont.count()) === 1, 'member /course: one Continue on the path');
expect((await cont.getAttribute('href')) === '/course/3' && (await cont.innerText()).includes('Continue'), 'member /course: Continue should open Session 3');
expect((await cont.getAttribute('aria-current')) === 'step', 'member /course: the Continue link marks the current step');
expect((await page.locator('.course-path [data-part="A"] .path-count').innerText()).includes('2 of 4 done'), 'member /course: Part A should read "2 of 4 done"');
expect((await page.locator('.course-path a[href="/course/complete"]').count()) === 1, 'member /course: the finish card links to /course/complete');
// Keyboard: the stops are links in order, so Tab reaches Session 1 before Session 3's Continue.
const order = await page.locator('.course-path a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
expect(order.indexOf('/course/1') < order.indexOf('/course/3') && order.indexOf('/course/3') < order.indexOf('/course/4'), 'member /course: links follow the path order');
await axe(page, 'member /course');

await page.goto(`${BASE}/study`);
expect((await stop(page, 1).getAttribute('data-state')) === 'here', 'member /study: Lesson 1 should be "here"');
expect((await stop(page, 2).getAttribute('data-state')) === 'next', 'member /study: Lesson 2 should be "up next"');
expect((await page.locator('.course-path a[href="/study/complete"]').count()) === 1, 'member /study: the finish card links to /study/complete');

// /study is On Its Own Terms only (Parts 0 to 4); each kind of writing is its own course with a shelf card.
const parts = await page.locator('.course-path [data-part]').evaluateAll((els) => els.map((e) => e.getAttribute('data-part')));
expect(parts.join(',') === 'start,observe,investigate,interpret,reflect', `member /study: only the On Its Own Terms parts (got ${parts.join(', ')})`);
expect((await page.locator('#courses a[href="/study/law"]').count()) === 1, 'member /study: the shelf links to Rescue Before Rules');
await axe(page, 'member /study');
// Rescue Before Rules walks lessons 15, 20, 21, 22, numbered 1 to 4 in its own course, locked for a new learner.
await page.goto(`${BASE}/study/law`);
const law = await page.locator('.course-path [data-part="law"] [data-stop]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-stop'))));
expect(law.join(',') === '15,20,21,22', `member /study/law: Law should walk lessons 15, 20, 21, 22 in that order (got ${law.join(',')})`);
expect(/Lesson 2/.test((await stop(page, 20).textContent()) ?? ''), 'member /study/law: lesson 20 shows as Lesson 2, its place in its course');
expect(/Step 2 · Investigate/.test((await stop(page, 20).textContent()) ?? ''), 'member /study/law: a kind lesson says which step it walks');
expect((await page.locator('[data-course-lock]').count()) === 1, 'member /study/law: a new learner sees the course lock');
await axe(page, 'member /study/law');

// Dark theme: the same path keeps AA contrast.
await page.emulateMedia({ colorScheme: 'dark' });
await page.evaluate(() => localStorage.setItem('enc-theme', 'dark'));
await page.goto(`${BASE}/course`);
await axe(page, 'member /course (dark)');
await page.evaluate(() => localStorage.removeItem('enc-theme'));
await page.emulateMedia({ colorScheme: 'light' });

// Spanish: the same path, in Spanish.
await ctx.addCookies([{ name: 'enc_lang', value: 'es', url: BASE }]);
await page.goto(`${BASE}/course`);
expect(((await stop(page, 3).textContent()) ?? '').includes('Estás aquí'), 'member /course (es): "Estás aquí" on the here stop');
expect((await page.locator('.course-path [data-part="A"] .path-count').innerText()).includes('2 de 4'), 'member /course (es): Part A count in Spanish');

await browser.close();
if (failures.length) {
  console.error(`e2e:path failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`e2e:path passed: visitor Begin + gated markers, member 1-2 done / 3 here / 4 next on /course, /study path, axe clean on ${axeRuns} page views.`);
