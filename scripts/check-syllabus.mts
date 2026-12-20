/**
 * The syllabus on the six courses' pages, as a visitor sees it, in every offered language: it is there
 * with its weeks, books and criteria, axe AA holds in light and dark, and nothing scrolls sideways.
 *   BASE=http://localhost:4165 npm run check:syllabus     (screenshots go to SHOTS)
 */
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
const BASE = process.env.BASE ?? 'http://localhost:4165';
const SHOTS = process.env.SHOTS ?? '';
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const failures: string[] = [];
const browser = await chromium.launch();
async function one(track: string, prefix: string) {
  const at = `${prefix}/study/${track}`;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}${at}`, { waitUntil: 'networkidle' });
  const lang = await page.evaluate(() => document.documentElement.lang.slice(0, 2));
  if (lang !== (prefix.slice(1) || 'en') || new URL(page.url()).pathname !== at) failures.push(`${at}: served in ${lang} at ${page.url()}`);
  const syl = page.locator(`[data-syllabus="${track}"]`);
  if ((await syl.count()) !== 1) { failures.push(`${at}: no syllabus`); return ctx.close(); }
  const weeks = await syl.locator('.syllabus-table').first().locator('tbody tr').count();
  if (weeks < 3) failures.push(`${at}: ${weeks} weeks`);
  if ((await syl.locator('cite').count()) < 3) failures.push(`${at}: books missing`);
  await page.addScriptTag({ path: axePath });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
    await page.evaluate((d) => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
    for (const width of [1280, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(120);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(`${at}: scrolls sideways at ${width}`);
      if (width === 1280 || width === 390) {
        const bad = await page.evaluate(async () => {
          // @ts-expect-error axe is injected above
          const r = await window.axe.run('[data-syllabus]', { runOnly: ['wcag2a', 'wcag2aa'] });
          return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes[0].target.join(' ')})`);
        });
        if (bad.length) failures.push(`${at} ${width}${dark ? ' dark' : ''}: ${bad.join('; ')}`);
        if (SHOTS) await syl.screenshot({ path: `${SHOTS}/syllabus-${prefix.slice(1) || 'en'}-${track}-${width}${dark ? '-dark' : ''}.png` });
      }
    }
  }
  await ctx.close();
}
for (const track of ['law', 'story', 'parable', 'poetry', 'prophecy', 'letter']) await Promise.all([one(track, ''), one(track, '/es')]);
await browser.close();
if (failures.length) { console.error(`check:syllabus failed:\n  ${failures.join('\n  ')}`); process.exit(1); }
console.log('check:syllabus OK: six courses, EN and ES, light and dark, 1280 to 320');
