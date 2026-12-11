/**
 * End-to-end check of the solo learner's depth blocks (critic panel F45, F98-F101, F104):
 * - "How sure are historians?": tapping a label reveals the course's label and why, a matching
 *   guess says so, a different one names both, "Clear my guesses" resets, and nothing is sent to the
 *   server or kept in the browser;
 * - a saved reflection: typing saves it ("Saved"), and it survives a reload;
 * - read vs practised: the rail starts at "not tried yet", "I did it today" turns the rail's practice
 *   state on at once and after a reload, /course shows the practised marker, and marking the session
 *   done turns "Reading done" on;
 * - "Looking back" at the end of Part A gathers the reflection and the practice day;
 * - signed out: the check still works and the reflection offers a free account;
 * - no sideways scroll at 390, and axe (axe-core) finds no WCAG A/AA violations on a session with
 *   every block, light and dark, English and Spanish, at 390 and 1280.
 *
 *   PGLITE_DIR=<tmp dir> npx next dev -p 4217 &   then   BASE=http://localhost:4217 npm run e2e:depth
 *
 * Signs up a throwaway account, so it runs against a local server only. SHOTS=<dir> saves screenshots.
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`e2e:depth runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const failures: string[] = [];
const expect = (ok: boolean, what: string) => void (ok || failures.push(what));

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
    const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
    return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')})`);
  });
  expect(violations.length === 0, `${where}: axe violations: ${violations.join('; ')}`);
}

async function signUp(page: Page) {
  await page.goto(`${BASE}/signup?next=/account`);
  await page.fill('input[name=name]', 'Depth Check');
  await page.fill('input[name=email]', `depth-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `depth-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/account', { timeout: 90_000 }), page.locator('form button[class*=btn]').last().click()]);
}

async function context(browser: Browser, state: Awaited<ReturnType<BrowserContext['storageState']>> | undefined, phone: boolean, lang = 'en', dark = false) {
  const ctx = await browser.newContext({
    storageState: state,
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: 'reduce',
    colorScheme: dark ? 'dark' : 'light',
  });
  await ctx.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
  if (dark) await ctx.addInitScript(() => localStorage.setItem('enc-theme', 'dark'));
  return ctx;
}

const open = async (page: Page, path: string) => {
  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle', timeout: 120_000 });
};
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const shot = async (page: Page, sel: string, name: string) => {
  if (!SHOTS) return;
  const el = page.locator(sel).first();
  if (!(await el.count())) return;
  await el.scrollIntoViewIfNeeded();
  await el.screenshot({ path: `${SHOTS}/${name}.png` });
};

/** Runs the check on a page: right guess, wrong guess, reset; and counts server calls while doing it. */
async function checkFlow(page: Page, where: string) {
  const card = page.locator('[data-check]').first();
  expect((await card.count()) === 1, `${where}: a "How sure are historians?" card`);
  if (!(await card.count())) return;
  const posts: string[] = [];
  const onReq = (r: { method(): string; url(): string }) => r.method() === 'POST' && posts.push(r.url());
  page.on('request', onReq);
  const storeBefore = await page.evaluate(() => Object.keys(localStorage).sort().join(','));
  await card.scrollIntoViewIfNeeded();

  const first = card.locator('.check-claim').first();
  expect(!(await first.locator('.check-reveal').count()), `${where}: nothing is revealed before a guess`);
  // A guess reveals the course's label. Learn it from the reveal, then make the other guess.
  await first.locator('.check-opt').first().click();
  const reveal = first.locator('.check-reveal');
  await reveal.waitFor({ timeout: 5000 });
  const truth = await reveal.locator('.conf').getAttribute('data-conf');
  expect(!!truth && /^(consensus|strong majority|debated|our read|rejected)$/.test(truth), `${where}: the reveal shows one of the five labels (${truth})`);
  expect(((await reveal.locator('.check-why').innerText()) ?? '').trim().length > 10, `${where}: the reveal says why`);
  expect((await first.locator('.check-opt[aria-pressed="true"]').count()) === 1, `${where}: the guess shows as pressed`);
  await first.locator(`.check-opt[data-conf="${truth}"]`).click();
  expect((await reveal.getAttribute('data-match')) === 'same', `${where}: the right guess says it matches`);
  const wrong = truth === 'consensus' ? 'rejected' : 'consensus';
  await first.locator(`.check-opt[data-conf="${wrong}"]`).click();
  expect((await reveal.getAttribute('data-match')) === 'differs', `${where}: a different guess names both`);
  // No score anywhere.
  expect(!/\b\d+\s*(\/|of|de)\s*\d+\s*(correct|right|correctas)/i.test(await card.innerText()), `${where}: no score is shown`);
  await card.getByRole('button', { name: /Clear my guesses|Borrar mis respuestas/ }).click();
  expect(!(await card.locator('.check-reveal').count()), `${where}: clearing hides every reveal`);
  await page.waitForTimeout(300);
  page.off('request', onReq);
  expect(posts.length === 0, `${where}: guessing sends nothing to the server (${posts.join(', ')})`);
  expect((await page.evaluate(() => Object.keys(localStorage).sort().join(','))) === storeBefore, `${where}: guessing keeps nothing in the browser`);
}

const browser = await chromium.launch();
const first = await browser.newContext();
await signUp(await first.newPage());
const state = await first.storageState();
await first.close();

// ---------------------------------------------------------------- desktop, signed in
{
  const ctx = await context(browser, state, false);
  const page = await ctx.newPage();
  await open(page, '/course/3');
  await checkFlow(page, '1280 /course/3');

  // The rail lists the blocks under their steps, with the read / practised states.
  const rail = page.locator('.reader-rail');
  for (const kind of ['check', 'reflect', 'deeper']) expect((await rail.locator(`.reader-sub[data-sub="${kind}"]`).count()) === 1, `1280: the rail lists the ${kind} block`);
  const states = rail.locator('[data-reader-states] li');
  expect((await states.count()) === 2, '1280: the rail shows a reading state and a practice state');
  expect((await states.nth(0).getAttribute('data-on')) === null, '1280: reading starts not done');
  expect((await states.nth(1).getAttribute('data-on')) === null && (await states.nth(1).innerText()).includes('not tried'), '1280: practice starts "not tried yet"');

  // A saved reflection, private, that survives a reload.
  const words = `The short list is enough to start with. ${Date.now()}`;
  const field = page.locator('[data-reflection="course:3/reflect/short-list"]');
  expect((await field.count()) === 1, '1280: the reflection box is on session 3');
  await field.scrollIntoViewIfNeeded();
  await field.fill(words);
  await field.blur();
  await page.waitForFunction(() => document.querySelector('[data-reflect-card] .autosave-chip')?.getAttribute('data-status') === 'saved' && !Object.keys(localStorage).some((k) => k.startsWith('enc-draft:')), null, { timeout: 15_000 }).catch(() => {});
  expect((await page.locator('[data-reflect-card] .autosave-chip').getAttribute('data-status')) === 'saved', '1280: the reflection says "Saved"');
  await shot(page, '[data-reflect-card]', 'reflect-1280');

  // Practised: "I did it today" turns the rail's state on at once.
  const did = page.locator('#practice button[aria-pressed]');
  await did.scrollIntoViewIfNeeded();
  await did.click();
  await page.waitForFunction(() => document.querySelector('.reader-rail [data-reader-states] li[data-kind="practice"]')?.hasAttribute('data-on'), null, { timeout: 10_000 }).catch(() => {});
  expect((await states.nth(1).getAttribute('data-on')) !== null, '1280: the practice state turns on when you check in');
  expect((await rail.locator('li[data-kind="practice"][data-practised]').count()) === 1, '1280: the rail marks the practice step as practised');

  await page.reload({ waitUntil: 'networkidle' });
  expect((await page.locator('[data-reflection="course:3/reflect/short-list"]').inputValue()) === words, '1280: the reflection survives a reload');
  expect((await page.locator('.reader-rail [data-reader-states] li[data-kind="practice"][data-on]').count()) === 1, '1280: practised survives a reload');
  await shot(page, '.reader-rail', 'rail-practised-1280');

  // Read: marking the session done (the end card moves on to session 4), then back.
  const complete = page.locator('[data-complete-button]').first();
  await complete.scrollIntoViewIfNeeded();
  await Promise.all([page.waitForURL((u) => u.pathname === '/course/4', { timeout: 30_000 }).catch(() => {}), complete.click()]);
  await open(page, '/course/3');
  expect((await page.locator('.reader-rail [data-reader-states] li').first().getAttribute('data-on')) !== null, '1280: "Reading done" after marking the session done');

  // The path: session 3 shows done and practised; session 2 shows neither marker.
  await open(page, '/course');
  expect((await page.locator('#stop-3 [data-practised]').count()) === 1, '1280 /course: session 3 shows "Practice tried"');
  expect((await page.locator('#stop-2 [data-practised]').count()) === 0, '1280 /course: session 2 has no practised marker');
  await shot(page, '#stop-3', 'path-stop3-1280');

  // Looking back at the end of Part A gathers the reflection and the practice day.
  await open(page, '/course/4');
  const look = page.locator('[data-lookback="A"]');
  expect((await look.count()) === 1, '1280 /course/4: the Part A "Looking back" card');
  expect((await look.locator('.lookback-notes').innerText().catch(() => '')).includes(words), '1280 /course/4: Looking back shows your Session 3 reflection');
  expect(/03[\s\S]*1 day/.test(await look.locator('.lookback-practices').innerText().catch(() => '')), '1280 /course/4: Looking back counts the Session 3 practice day');
  expect((await page.locator('[data-deeper]').count()) === 1, '1280 /course/4: a Go deeper card');
  await shot(page, '[data-lookback]', 'lookback-1280');
  await checkFlow(page, '1280 /course/4');
  await axe(page, '1280 /course/4 light');
  await ctx.close();
}

// ---------------------------------------------------------------- phone, dark, Spanish
for (const [lang, dark] of [['en', false], ['en', true], ['es', false], ['es', true]] as const) {
  const ctx = await context(browser, state, true, lang, dark);
  const page = await ctx.newPage();
  await open(page, '/course/4');
  const where = `390 /course/4 ${lang} ${dark ? 'dark' : 'light'}`;
  await checkFlow(page, where);
  expect((await overflow(page)) <= 0, `${where}: no sideways scroll`);
  if (lang === 'es') expect((await page.locator('[data-check] .kicker').innerText()).toLowerCase().includes('historiadores'), `${where}: the check speaks Spanish`);
  // Leave one claim revealed for axe.
  await page.locator('[data-check] .check-claim').first().locator('.check-opt').nth(2).click();
  await axe(page, where);
  await shot(page, '[data-check]', `check-390-${lang}-${dark ? 'dark' : 'light'}`);
  await shot(page, '[data-lookback]', `lookback-390-${lang}-${dark ? 'dark' : 'light'}`);
  await shot(page, '[data-deeper]', `deeper-390-${lang}-${dark ? 'dark' : 'light'}`);
  await ctx.close();
}
for (const [lang, dark] of [['en', true], ['es', false], ['es', true]] as const) {
  const ctx = await context(browser, state, false, lang, dark);
  const page = await ctx.newPage();
  await open(page, '/course/4');
  await page.locator('[data-check] .check-claim').first().locator('.check-opt').nth(1).click();
  await axe(page, `1280 /course/4 ${lang} ${dark ? 'dark' : 'light'}`);
  await shot(page, '[data-check]', `check-1280-${lang}-${dark ? 'dark' : 'light'}`);
  await shot(page, '[data-deeper]', `deeper-1280-${lang}-${dark ? 'dark' : 'light'}`);
  await shot(page, '[data-lookback]', `lookback-1280-${lang}-${dark ? 'dark' : 'light'}`);
  await ctx.close();
}

// ---------------------------------------------------------------- every session, phone
// Sessions with their depth written so far (tests/depth.test.ts COVERED); each one has the check, a
// reflection and Go deeper, the part ends have Looking back, and nothing scrolls sideways.
const WRITTEN = 13;
const PART_ENDS = new Set([4, 8, 11, 13]);
{
  const ctx = await context(browser, state, true);
  const page = await ctx.newPage();
  for (let n = 1; n <= WRITTEN; n++) {
    await open(page, `/course/${n}`);
    const has = async (sel: string) => (await page.locator(sel).count()) > 0;
    expect((await has('[data-check]')) && (await has('[data-reflect-card]')) && (await has('[data-deeper]')), `390 /course/${n}: check, reflection and Go deeper`);
    expect((await has('[data-lookback]')) === PART_ENDS.has(n), `390 /course/${n}: Looking back only at a part's end`);
    expect((await overflow(page)) <= 0, `390 /course/${n}: no sideways scroll`);
  }
  await ctx.close();
}

// ---------------------------------------------------------------- signed out
{
  const ctx = await context(browser, undefined, true);
  const page = await ctx.newPage();
  await open(page, '/course/1');
  await checkFlow(page, '390 /course/1 signed out');
  const card = page.locator('[data-reflect-card]');
  expect((await card.locator('textarea').count()) === 0 && (await card.locator('a[href^="/signup"]').count()) === 1, '390 /course/1 signed out: the reflection offers a free account instead of a box');
  expect((await page.locator('[data-reader-states]').count()) === 0, '390 /course/1 signed out: no read / practised states');
  expect((await overflow(page)) <= 0, '390 /course/1 signed out: no sideways scroll');
  await axe(page, '390 /course/1 signed out');
  await ctx.close();
}

await browser.close();
if (failures.length) {
  console.error(`e2e:depth: ${failures.length} problem(s):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`e2e:depth: all checks passed (${axeRuns} axe runs)`);
