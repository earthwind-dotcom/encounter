/**
 * Stage panel check: answering "Where are you with following Jesus?" shows the matching panel in
 * place, in English, Spanish and Portuguese; "I'd rather not say" clears it; and the opt-in button
 * lands on /talk with "I think I want to follow Jesus" preselected (nothing is sent from there).
 *
 *   PGLITE_DIR=<tmp dir> npx next dev -p 3563 &   then   BASE=http://localhost:3563 npm run check:stage
 *
 * Signs up throwaway accounts, so it runs against a local server only. SHOTS=<dir> saves screenshots.
 */
import { chromium, type Page } from 'playwright';
import { STAGE_COPY, STAGE_OPTIONS } from '../src/lib/stage-copy.ts';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:stage runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS;
// The languages on offer: a saved Portuguese choice opens the English page since Dec 2026 (src/lib/i18n.ts).
const LANGS = ['en', 'es'] as const;
const label = (id: string, l: (typeof LANGS)[number]) => STAGE_OPTIONS.find((o) => o.id === id)!.label[l];

const failures: string[] = [];
const expect = (ok: boolean, what: string) => void (ok || failures.push(what));

async function signUp(page: Page, lang: string, next: string) {
  await page.goto(`${BASE}/signup?next=${encodeURIComponent(next)}`);
  await page.fill('input[name=name]', 'Stage Check');
  await page.fill('input[name=email]', `stage-${lang}-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `stage-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === next), page.locator('form button[class*=btn]').last().click()]);
}

async function choose(page: Page, id: string, lang: (typeof LANGS)[number]) {
  await page.locator('fieldset label', { hasText: label(id, lang) }).first().click();
  const panel = page.locator(`[data-stage-panel="${id}"]`);
  await panel.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
  return panel;
}

const browser = await chromium.launch();
for (const lang of LANGS) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
  const page = await ctx.newPage();
  await signUp(page, lang, '/course/1');
  await page.waitForLoadState('networkidle'); // let the picker hydrate before clicking it
  // Session 1's end card holds the question, folded shut.
  await page.locator('details summary', { hasText: STAGE_COPY.legend[lang] }).first().click();

  for (const id of ['ready', 'following'] as const) {
    const panel = await choose(page, id, lang);
    const text = (await panel.innerText().catch(() => '')) ?? '';
    expect(text.includes(STAGE_COPY[id === 'ready' ? 'readyWelcome' : 'followingWelcome'][lang]), `${lang} ${id}: welcome missing`);
    expect(text.toLowerCase().includes(STAGE_COPY.nextTitle[lang].toLowerCase()), `${lang} ${id}: "what happens next" missing`);
    expect((await panel.locator('a[href="/talk?topic=follow"]').count()) === 1, `${lang} ${id}: opt-in button missing`);
    if (SHOTS && id === 'ready') await panel.screenshot({ path: `${SHOTS}/panel-${lang}-ready-390.png` });
  }
  for (const [id, key] of [['not_for_me', 'notForMe'], ['taking_space', 'takingSpace']] as const) {
    const panel = await choose(page, id, lang);
    const text = (await panel.innerText().catch(() => '')) ?? '';
    expect(text.includes(STAGE_COPY[key][lang]), `${lang} ${id}: panel copy missing`);
    expect((await panel.locator('a[href*="topic=follow"]').count()) === 0, `${lang} ${id}: must not offer the follow check-in`);
    expect((await panel.locator('a[href="/talk"]').count()) === (id === 'taking_space' ? 1 : 0), `${lang} ${id}: talk link count`);
    if (SHOTS) await panel.screenshot({ path: `${SHOTS}/panel-${lang}-${id}-390.png` });
  }
  await page.getByRole('button', { name: STAGE_COPY.rather[lang] }).click();
  await page.locator('[data-stage-panel="cleared"]').waitFor({ state: 'visible', timeout: 10_000 }).catch(() => failures.push(`${lang}: cleared panel missing`));
  expect((await page.locator('fieldset input[type=radio]:checked').count()) === 0, `${lang}: a stage is still checked after clearing`);

  // The opt-in button's target preselects the topic; nothing is sent until the form is submitted.
  await page.goto(`${BASE}/talk?topic=follow`);
  expect((await page.locator('select[name=topic]').inputValue()) === 'follow', `${lang}: /talk?topic=follow did not preselect`);
  await page.goto(`${BASE}/talk?topic=nonsense`);
  expect((await page.locator('select[name=topic]').inputValue()) === '', `${lang}: unknown topic was not ignored`);
  await ctx.close();
}
await browser.close();

if (failures.length) {
  console.error(`Stage panel check failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`Stage panel OK in ${LANGS.join(', ')}: panels for ready, following, not for me, taking space; clear; /talk?topic=follow.`);
