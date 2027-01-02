/**
 * After the yes check (F39 F40 F170): /follow, /follow/rhythm and /follow/threshold open without an
 * account in English and Spanish, light and dark, at 390 and 1280; nothing scrolls
 * sideways; axe finds no WCAG A/AA violations; the offer's Yes answer links to /follow; and a
 * member's notebook field on Rhythm keeps what they type across a reload.
 *
 *   PGLITE_DIR=<tmp dir> npx next dev -p 4071 &   then   BASE=http://localhost:4071 npm run check:follow
 *
 * Signs up a throwaway account, so it runs against a local server only. SHOTS=<dir> saves screenshots.
 * The four pieces of the first weeks (F41 F35) are checked the same way. EXTRA=/a,/b adds more pages.
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { FOLLOW, RHYTHM, STAGE_NAMES } from '../src/lib/follow-copy.ts';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:follow runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS;
const LANGS = ['en', 'es'] as const; // Portuguese isn't offered yet (OFFERED_LANGS)
const FIRST_WEEKS = ['creed', 'table', 'church', 'doubt-after-yes'].map((s) => `/follow/first-weeks/${s}`);
const PAGES = ['/follow', '/follow/rhythm', '/follow/threshold', ...FIRST_WEEKS, ...(process.env.EXTRA ?? '').split(',').filter(Boolean)];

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

const browser = await chromium.launch();
for (const theme of ['light', 'dark'] as const) {
  for (const lang of LANGS) {
    for (const width of [390, 1280]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: theme, isMobile: width < 500, hasTouch: width < 500 });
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
        if (theme === 'light' || width === 390) await axe(page, where);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/${slug(path)}-${lang}-${theme}-${width}.png`, fullPage: true });
      }
      if (theme === 'light' && width === 1280) {
        await page.goto(`${BASE}/follow`);
        const text = await page.locator('main').innerText();
        expect(text.includes(FOLLOW.title[lang]), `/follow ${lang}: title missing`);
        expect(text.toLowerCase().includes(STAGE_NAMES.rhythm[lang].toLowerCase()) && text.toLowerCase().includes(STAGE_NAMES.threshold[lang].toLowerCase()), `/follow ${lang}: the two stages are missing`);
        expect((await page.locator('#first-weeks a[data-first-weeks]').count()) === FIRST_WEEKS.length, `/follow ${lang}: the first weeks are not all listed`);
        for (const href of FIRST_WEEKS) {
          await page.goto(`${BASE}${href}`);
          expect((await page.locator('[data-follow-practice]').count()) === 1, `${href} ${lang}: no practice`);
          expect((await page.locator('a[data-next-piece]').count()) === 1, `${href} ${lang}: no next piece`);
        }
        await page.goto(`${BASE}/follow`);
        expect((await page.locator('a[data-follow-door="/follow/rhythm"]').count()) === 1 && (await page.locator('a[data-follow-door="/follow/threshold"]').count()) === 1, `/follow ${lang}: the two doors are missing`);
        await page.goto(`${BASE}/follow/rhythm`);
        expect((await page.locator('.follow-movement').count()) === 6, `/follow/rhythm ${lang}: expected six movements`);
        expect((await page.locator('a[data-practice]').count()) >= 8, `/follow/rhythm ${lang}: expected every practice linked`);
        expect((await page.getByText(RHYTHM.endTitle[lang]).count()) === 1, `/follow/rhythm ${lang}: "no graduation" missing`);
        await page.goto(`${BASE}/course/pathway/offer`);
        expect((await page.locator('#yes a[href="/follow"]').count()) === 1, `offer ${lang}: the Yes answer has no link to /follow`);
      }
      await ctx.close();
    }
  }
}

// A member: the Rhythm notebook field saves itself and comes back after a reload.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=${encodeURIComponent('/follow/rhythm')}`);
  await page.fill('input[name=name]', 'Follow Check');
  await page.fill('input[name=email]', `follow-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `follow-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/follow/rhythm'), page.locator('form button[class*=btn]').last().click()]);
  await page.waitForLoadState('networkidle');
  const box = page.locator('textarea[data-reflection="follow:serve"]');
  expect((await box.count()) === 1, 'member /follow/rhythm: no notebook field');
  if (await box.count()) {
    const words = `Brought soup to a neighbor ${Date.now()}`;
    await box.fill(words);
    await box.blur();
    await page.waitForTimeout(2500);
    await page.reload();
    expect((await page.locator('textarea[data-reflection="follow:serve"]').inputValue()) === words, 'member /follow/rhythm: the note did not survive a reload');
    await page.goto(`${BASE}/study/notebook`);
    expect((await page.locator('a[href="/follow/rhythm#serve"]').count()) >= 1, 'member notebook: the Rhythm note is not listed');
  }
  for (const [href, key] of [['/follow/threshold', 'follow:threshold'], ...FIRST_WEEKS.map((h) => [h, `follow:${h.split('/').pop()}`])]) {
    await page.goto(`${BASE}${href}`);
    expect((await page.locator(`textarea[data-reflection="${key}"]`).count()) === 1, `member ${href}: no notebook field`);
  }
  {
    await page.goto(`${BASE}/follow/first-weeks/creed`);
    await page.waitForLoadState('networkidle');
    const creed = page.locator('textarea[data-reflection="follow:creed"]');
    const words = `The line about the dead ${Date.now()}`;
    await creed.fill(words);
    await creed.blur();
    await page.waitForTimeout(2500);
    await page.goto(`${BASE}/study/notebook`);
    expect((await page.locator('a[href="/follow/first-weeks/creed#notebook"]').count()) >= 1, 'member notebook: the Creed note is not listed');
  }
  await ctx.close();
}
await browser.close();

if (failures.length) {
  console.error(`After the yes check failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`After the yes check passed: ${PAGES.length} pages, ${LANGS.length} languages, light and dark, 390 and 1280.`);
