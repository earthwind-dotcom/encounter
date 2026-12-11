/**
 * Before your first night check (F125), in a real browser: a facilitator finds the track from the
 * desk and from the group kit; the track, every piece and the one-page summary open in English,
 * Spanish and Portuguese, light and dark, at 320, 390, 768, 1024 and 1280 without scrolling
 * sideways; axe finds no WCAG A/AA violations; each piece has a checklist and a try-it step;
 * "I've done this" saves and the path moves on; a learner is turned away.
 *
 *   ADMIN_EMAILS=first-night-leader@example.test PGLITE_DIR=$(mktemp -d) npx next dev -p 4711 &
 *   then   BASE=http://localhost:4711 npm run check:first-night
 *
 * ADMIN_EMAILS makes the leader account an admin, who may open the desk. Local servers only: it
 * signs up throwaway accounts. SHOTS=<dir> saves screenshots (EN and ES; PT for the track page).
 */
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { chromium, type Browser, type Page } from 'playwright';
import { FN } from '../src/lib/first-night-copy.ts';

const BASE = process.env.BASE ?? 'http://localhost:4711';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:first-night runs against a local server only, not ${BASE}`);
const LEADER = process.env.FIRST_NIGHT_LEADER ?? 'first-night-leader@example.test';
const PASSWORD = 'first-night-check-password';
const SHOTS = process.env.SHOTS;
const LANGS = ['en', 'es', 'pt'] as const;
const WIDTHS = [320, 390, 768, 1024, 1280];
// In track order (frontmatter `order`), as the pages list them.
const SLUGS = readdirSync('content/leaders')
  .filter((f) => /^[a-z0-9-]+\.md$/.test(f))
  .map((f) => ({ slug: f.replace(/\.md$/, ''), order: Number(matter(readFileSync(`content/leaders/${f}`, 'utf8')).data.order) }))
  .sort((a, b) => a.order - b.order)
  .map((x) => x.slug);
const TRACK = '/facilitate/first-night';
const PAGES = [TRACK, ...SLUGS.map((s) => `${TRACK}/${s}`), `${TRACK}/summary`];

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
const slug = (p: string) => p.replace(/\W+/g, '_').replace(/^_/, '');

async function signUp(browser: Browser, email: string, name: string) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=/account`);
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=name]', name);
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASSWORD);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/account', { timeout: 30_000 }), page.locator('form button[class*=btn]').last().click()]);
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signin?next=/account`);
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASSWORD);
  await Promise.all([page.waitForURL((u) => u.pathname === '/account', { timeout: 30_000 }), page.locator('form button[class*=btn]').last().click()]);
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

const browser = await chromium.launch();
let leader;
try {
  leader = await signUp(browser, LEADER, 'First Night Leader');
} catch {
  leader = await signIn(browser, LEADER); // a rerun against the same database
}

// 1. The way in: one line on the desk, a button on the kit; the track lists every piece.
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: leader });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/facilitate`);
  // Without the desk every later step fails too (each page redirects the leader home, which for a
  // Spanish or Portuguese cookie is /es or /pt, and "prints" the home page): stop here with the cause.
  if (new URL(page.url()).pathname !== '/facilitate') {
    await browser.close();
    console.error(`Before your first night check failed: the leader account can't open the desk (at ${page.url()}). Start the server with ADMIN_EMAILS including ${LEADER}.`);
    process.exit(1);
  }
  expect((await page.locator(`a[data-first-night][href="${TRACK}"]`).count()) === 1, '/facilitate: no link to the track');
  await page.goto(`${BASE}/facilitate/group-kit`);
  expect((await page.locator(`a[data-first-night][href="${TRACK}"]`).count()) === 1, '/facilitate/group-kit: no link to the track');
  await page.goto(`${BASE}${TRACK}`);
  for (const s of SLUGS) expect((await page.locator(`.course-path a[href="${TRACK}/${s}"]`).count()) >= 1, `${TRACK}: ${s} is not on the path`);
  expect((await page.locator(`.course-path a[href="${TRACK}/summary"]`).count()) === 1, `${TRACK}: the finish card does not lead to the summary`);

  // 2. "I've done this" saves, and the path moves on to the next piece.
  const first = `${TRACK}/${SLUGS[0]}`;
  await page.goto(`${BASE}${first}`);
  await page.waitForLoadState('networkidle');
  // The mark is LearnerTools' pressed button; its label is FN.markDone, then FN.done.
  const mark = page.locator('[data-mark-done] button[aria-pressed]');
  expect((await mark.count()) === 1, `${first}: no "I've done this" button`);
  if ((await mark.count()) === 1) {
    if ((await mark.getAttribute('aria-pressed')) === 'true') await mark.click(); // left done by an earlier run
    await page.waitForFunction(() => document.querySelector('[data-mark-done] button')?.getAttribute('aria-pressed') === 'false');
    expect((await mark.innerText()).trim() === FN.markDone.en, `${first}: the button does not say "${FN.markDone.en}"`);
    await mark.click();
    await page.waitForFunction(() => document.querySelector('[data-mark-done] button')?.getAttribute('aria-pressed') === 'true', null, { timeout: 10_000 });
    expect((await mark.innerText()).trim() === FN.done.en, `${first}: the button does not say "${FN.done.en}" once marked`);
    await page.goto(`${BASE}${TRACK}`);
    expect((await page.locator(`li[data-stop="1"][data-state="done"]`).count()) === 1, `${TRACK}: piece 1 is not shown as done after marking it`);
    expect((await page.locator(`li[data-stop="2"][data-state="here"]`).count()) === 1, `${TRACK}: piece 2 is not "here" after piece 1 is done`);
    // Clear it again so the screenshots show a fresh leader's path.
    await page.goto(`${BASE}${first}`);
    await page.waitForLoadState('networkidle');
    await mark.click();
    await page.waitForFunction(() => document.querySelector('[data-mark-done] button')?.getAttribute('aria-pressed') === 'false', null, { timeout: 10_000 });
  }
  await ctx.close();
}

// 3. A learner is turned away.
{
  const learner = await signUp(browser, `first-night-learner-${Date.now()}@example.test`, 'Learner Check');
  const ctx = await browser.newContext({ storageState: learner });
  const page = await ctx.newPage();
  for (const p of [TRACK, `${TRACK}/${SLUGS[0]}`, `${TRACK}/summary`]) {
    await page.goto(`${BASE}${p}`);
    expect(new URL(page.url()).pathname === '/', `a learner can open ${p}`);
  }
  await ctx.close();
}

// 4. Every page, every language, light and dark, every width.
for (const theme of ['light', 'dark'] as const) {
  for (const lang of LANGS) {
    for (const width of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: theme, isMobile: width < 500, hasTouch: width < 500, storageState: leader });
      await ctx.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
      await ctx.addInitScript((t) => localStorage.setItem('enc-theme', t), theme);
      const page = await ctx.newPage();
      for (const path of PAGES) {
        const res = await page.goto(`${BASE}${path}`);
        const where = `${path} ${lang} ${theme} ${width}`;
        expect(res?.status() === 200, `${where}: status ${res?.status()}`);
        expect(new URL(page.url()).pathname === path, `${where}: redirected to ${page.url()}`);
        expect((await page.locator('h1').count()) === 1, `${where}: expected one h1`);
        expect(!(await sideways(page)), `${where}: scrolls sideways`);
        if (path !== TRACK && !path.endsWith('/summary')) {
          expect((await page.locator('[data-checklist] li').count()) >= 3, `${where}: no checklist`);
          expect((await page.locator('[data-try]').count()) === 1, `${where}: no try-it step`);
          expect((await page.locator('a[data-next-piece]').count()) === 1, `${where}: no way on`);
        }
        if (path.endsWith('/summary')) expect((await page.locator('[data-summary] .leader-sheet-piece').count()) === SLUGS.length, `${where}: the summary is missing a piece`);
        if ((width === 390 || width === 1280) && (theme === 'light' || width === 390)) await axe(page, where);
        if (SHOTS && (width === 390 || width === 1280) && (lang !== 'pt' || path === TRACK))
          await page.screenshot({ path: `${SHOTS}/${slug(path)}-${lang}-${theme}-${width}.png`, fullPage: true });
      }
      await ctx.close();
    }
  }
}

// 5. The summary fits on one printed page (US letter).
{
  const ctx = await browser.newContext({ storageState: leader });
  const page = await ctx.newPage();
  for (const lang of ['en', 'es'] as const) {
    await ctx.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    await page.goto(`${BASE}${TRACK}/summary`);
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'Letter', margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' }, printBackground: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    expect(pages === 1, `${TRACK}/summary ${lang}: prints on ${pages} pages, not one`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/summary-print-${lang}.png`, fullPage: true });
    await page.emulateMedia({ media: 'screen' });
  }
  await ctx.close();
}
await browser.close();

if (failures.length) {
  console.error(`Before your first night check failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`Before your first night check passed: ${PAGES.length} pages, 3 languages, light and dark, ${WIDTHS.join('/')}.`);
