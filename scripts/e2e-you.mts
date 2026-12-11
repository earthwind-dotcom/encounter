/**
 * End-to-end check of the You page (/you), the member's own space:
 * - a member who finished Session 1, wrote a note and marked a Hard Question done sees 1 of 13 on
 *   the course ring, the note in "What you've written", and the question in its list;
 * - the notebook search narrows to the note and says when nothing matches;
 * - "Download as Markdown" downloads an .md file holding the note, and the export refuses a visitor;
 * - on a phone the You tab (and the top bar's avatar) land on /you; at 1280 the avatar menu links to it;
 * - nothing on the page counts faith: no streaks, no badges, the private question stays folded;
 * - axe (axe-core) finds no WCAG A/AA violations, light and dark, in EN and ES, and the page never
 *   scrolls sideways at 320 / 390 / 768.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run e2e:you
 *
 * Signs up a throwaway account, so it runs against a local server only. SHOTS=<dir> saves screenshots.
 */
import { chromium, type Page } from 'playwright';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`e2e:you runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS;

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

const NOTE = `Mustard seed thought ${Date.now()}`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', acceptDownloads: true });
const page = await ctx.newPage();

// The export refuses a visitor.
expect((await page.request.get(`${BASE}/api/notebook/export`)).status() === 401, 'visitor: the export should answer 401');

await page.goto(`${BASE}/signup?next=/`);
await page.fill('input[name=name]', 'Ruth Example');
await page.fill('input[name=email]', `you-${Date.now()}@example.test`);
await page.fill('input[name=password]', `you-check-${Date.now()}`);
await page.check('input[name=consent]');
await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('form button[class*=btn]').last().click()]);

// A new member: an empty notebook, 0 of 13, no export link (nothing to export yet).
await page.goto(`${BASE}/you`, { waitUntil: 'networkidle' });
expect((await page.locator('h1').innerText()).includes('Ruth Example'), 'new member: the page should be headed with their name');
expect((await page.locator('[data-track="you-course"] .ring-link').innerText()).replace(/\s+/g, '').includes('0/13'), 'new member: the course ring should read 0/13');
expect((await page.locator('#notebook a[data-export-notes]').count()) === 0, 'new member: no export link before anything is written');
expect((await page.locator('[data-stage-card]').count()) === 0, 'new member: the private question waits until after Session 1');

// Finish Session 1 the way a reader does.
await page.goto(`${BASE}/course/1`);
const end = page.locator('section[aria-label^="End of session"]');
await end.scrollIntoViewIfNeeded();
await Promise.all([page.waitForURL((u) => u.pathname === '/course/2'), end.getByRole('button', { name: /Done, next session/ }).click()]);

// A note under a Hard Question, and the question marked done.
await page.goto(`${BASE}/questions/trinity`, { waitUntil: 'networkidle' });
const box = page.locator('textarea[id^="note-"]');
await box.click();
await box.pressSequentially(NOTE, { delay: 5 });
await page.locator('.autosave-chip[data-status="saved"]').first().waitFor({ timeout: 15_000 }).catch(() => failures.push('the note never showed as saved'));
const mark = page.getByRole('button', { name: 'Mark as done' }).first();
if (await mark.count()) {
  await mark.click();
  await page.locator('main button[aria-pressed="true"]').first().waitFor({ timeout: 10_000 }).catch(() => failures.push('marking the question done did not stick'));
}

await page.goto(`${BASE}/you`, { waitUntil: 'networkidle' });
const ring = await page.locator('[data-track="you-course"] .ring-link').innerText();
expect(ring.replace(/\s+/g, '').includes('1/13'), `after Session 1 the course ring reads "${ring}"`);
expect(ring.includes('1 of 13'), 'the ring has no text equivalent');
expect((await page.locator('[data-track="you-course"] a[href="/course/2"]').count()) === 1, 'the course card should point on to Session 2');
const notes = page.locator('[data-you-notes] li');
expect((await notes.first().innerText()).includes(NOTE), 'the recent note should be first in "What you’ve written"');
expect((await page.locator('#you-hq-h').locator('..').locator('a[href="/questions/trinity"]').count()) === 1, 'the finished Hard Question should be listed');
expect((await page.locator('[data-you-stats] li').first().innerText()).trim().startsWith('1'), 'the "sessions walked" tile should read 1');
expect((await page.locator('[data-stage-card]').count()) === 1, 'after Session 1 the private question card should be there');
expect((await page.locator('[data-stage-card]').getAttribute('open')) === null, 'the private question card should start folded');
const body = (await page.locator('main').innerText()).toLowerCase();
for (const word of ['streak', 'days running', 'badge', 'leaderboard', 'ranking'])
  expect(!body.includes(word), `the You page should never mention "${word}"`);

// Search narrows the list; nonsense says so.
const search = page.locator('#notebook input[type=search]');
await search.fill('mustard');
expect((await notes.count()) === 1 && (await notes.first().innerText()).includes(NOTE), 'searching "mustard" should find the note');
await search.fill('zzqqxx');
expect((await notes.count()) === 0 && (await page.locator('#notebook').innerText()).includes('Nothing you’ve written matches'), 'a search with no match should say so');
await search.fill('');

// The export downloads a Markdown file with the note in it.
const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#notebook a[data-export-notes]').click()]);
expect(/^encounter-notes-\d{4}-\d{2}-\d{2}\.md$/.test(download.suggestedFilename()), `export file name "${download.suggestedFilename()}"`);
const md = readFileSync((await download.path())!, 'utf8');
expect(md.startsWith('# My Encounter notes') && md.includes(NOTE), 'the exported Markdown should hold the note');

if (SHOTS) await page.screenshot({ path: `${SHOTS}/you-e2e-1280.png`, fullPage: true });

// Desktop: the avatar menu offers the You page.
await page.goto(`${BASE}/questions`, { waitUntil: 'load' });
await page.locator('header button[aria-haspopup="menu"]').click();
expect((await page.locator('[role="menu"] a[href="/you"]').count()) === 1, '1280: the avatar menu should link to /you');

// axe and no sideways scroll, light and dark, EN and ES, at three widths.
for (const lang of ['en', 'es'] as const) {
  await ctx.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${BASE}/you`, { waitUntil: 'networkidle' });
      const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(o <= 0, `${lang} ${scheme} ${width}: /you scrolls sideways by ${o}px`);
      if (width === 390 || width === 1280) await axe(page, `${lang} ${scheme} ${width} /you`);
    }
  }
}
await ctx.addCookies([{ name: 'enc_lang', value: 'en', url: BASE }]);
await page.emulateMedia({ colorScheme: 'light' });

// Phone: the You tab and the avatar both land here.
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/questions`, { waitUntil: 'load' });
const youTab = page.locator('nav.tabbar .tab').nth(4);
expect((await youTab.getAttribute('href')) === '/you', '390: the You tab should link to /you');
await Promise.all([page.waitForURL((u) => u.pathname === '/you'), youTab.click()]);
expect((await page.locator('nav.tabbar .tab').nth(4).getAttribute('aria-current')) === 'page', '390 /you: the You tab should be current');
await page.goto(`${BASE}/course/3`, { waitUntil: 'load' });
await Promise.all([page.waitForURL((u) => u.pathname === '/you'), page.locator('header a[data-you-button]').click()]);

await browser.close();
if (failures.length) {
  console.error(`e2e:you failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('e2e:you passed: progress, recent note, search, Markdown export, the You tab and avatar, axe AA light and dark, EN and ES.');
