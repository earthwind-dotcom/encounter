/**
 * Finishing well (PR 20): the phone bar walks the lesson ("Next step") until the last step, then
 * reads "Finish"; completing Session 13 shows a short done state and lands on /course/complete;
 * under reduced motion the done state shows with no scale; Session 1's first impression is read
 * back on Session 13; the three doors open #yes, #not-yet and #no on the offer page in the reader's
 * language (/course/pathway/offer in English, /es/... and /pt/... since the language URLs of #96);
 * the last On Its Own Terms lesson lands on /study/complete. English, Spanish and Portuguese.
 *
 *   PGLITE_DIR=<tmp dir> npx next dev -p 3571 &   then   BASE=http://localhost:3571 npm run check:finish
 *
 * Signs up throwaway accounts, so it runs against a local server only. SHOTS=<dir> saves screenshots.
 */
import { chromium, type Browser, type Page } from 'playwright';
import { BAR, DOORS, FINISH, IMPRESSION } from '../src/lib/finish.ts';

const BASE = process.env.BASE ?? 'http://localhost:3571';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:finish runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS;
const LANGS = ['en', 'es'] as const; // Portuguese isn't offered yet (OFFERED_LANGS)
type L = (typeof LANGS)[number];
// The offer page has a Spanish and a Portuguese address (src/lib/lang-url.ts); /course/complete does not.
const OFFER = (lang: L) => `${lang === 'en' ? '' : `/${lang}`}/course/pathway/offer`;
const HTML_LANG: Record<L, string> = { en: 'en', es: 'es' };

const failures: string[] = [];
const expect = (ok: boolean, what: string) => void (ok || failures.push(what));

async function signUp(page: Page, tag: string, next: string) {
  await page.goto(`${BASE}/signup?next=${encodeURIComponent(next)}`);
  await page.fill('input[name=name]', 'Finish Check');
  await page.fill('input[name=email]', `finish-${tag}-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `finish-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === next, { timeout: 60_000 }), page.locator('form button[class*=btn]').last().click()]);
  await page.waitForLoadState('networkidle');
}

async function context(browser: Browser, lang: L, opts: { phone?: boolean; reduced?: boolean } = {}) {
  const ctx = await browser.newContext({
    viewport: opts.phone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    isMobile: !!opts.phone,
    hasTouch: !!opts.phone,
    reducedMotion: opts.reduced ? 'reduce' : 'no-preference',
  });
  await ctx.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
  return ctx;
}

/** Clicks the end card's button, checks the done state is on screen before the page moves, and waits for the landing. */
async function completeAndLand(page: Page, to: string, lang: L, reduced: boolean) {
  const button = page.locator('[data-complete-button]');
  await button.scrollIntoViewIfNeeded();
  const t0 = Date.now();
  await button.click();
  const celebrating = page.locator('[data-complete-button][data-celebrating]');
  await celebrating.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => failures.push(`${lang}: no done state on the button`));
  const check = page.locator('[data-complete-button] .done-check');
  const style = await check.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { name: cs.animationName, transform: cs.transform };
  }).catch(() => null);
  if (reduced) {
    expect(!!style && style.name === 'none' && (style.transform === 'none' || style.transform === ''), `${lang}: reduced motion still animates the check (${JSON.stringify(style)})`);
  } else {
    expect(!!style && style.name === 'done-check', `${lang}: the check has no pop animation (${JSON.stringify(style)})`);
  }
  await page.waitForURL((u) => u.pathname === to, { timeout: 30_000 }).catch(() => failures.push(`${lang}: did not land on ${to} (at ${page.url()})`));
  // The done state is seen for about 650ms before moving on.
  expect(Date.now() - t0 >= 600, `${lang}: moved on after ${Date.now() - t0}ms, before the done state could be seen`);
}

const browser = await chromium.launch();
for (const lang of LANGS) {
  // Phone: Session 1's first impression, then the bar on Session 13, then finishing it.
  const ctx = await context(browser, lang, { phone: true, reduced: lang === 'es' });
  const page = await ctx.newPage();
  await signUp(page, lang, '/course/1');
  const impression = `First impression ${lang}: a fast, strange story.`;
  const field = page.locator('[data-reflection="course:first-impression"]');
  await field.fill(impression);
  await field.blur();
  await page.waitForTimeout(2500);

  await page.goto(`${BASE}/course/13`);
  await page.waitForLoadState('networkidle');
  const then = page.locator('[data-then-now]');
  expect((await then.innerText().catch(() => '')).includes(impression), `${lang}: Session 13 doesn't read back the first impression`);
  expect((await then.innerText().catch(() => '')).includes(IMPRESSION.thenPrompt[lang]), `${lang}: Then and now prompt missing`);

  const barButton = page.locator('.lesson-bar [data-bar-action]');
  expect((await barButton.getAttribute('data-bar-action')) === 'next-step', `${lang}: the bar doesn't start on "Next step"`);
  expect((await barButton.innerText()).includes(BAR.nextStep[lang]), `${lang}: bar label is not "${BAR.nextStep[lang]}"`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/bar-next-${lang}-390.png` });
  // Walk the steps with the bar until it says Finish.
  for (let i = 0; i < 12; i++) {
    if ((await barButton.getAttribute('data-bar-action')) !== 'next-step') break;
    await barButton.click();
    await page.waitForTimeout(400);
  }
  expect((await barButton.getAttribute('data-bar-action')) === 'finish', `${lang}: the bar never reached "Finish"`);
  expect((await barButton.innerText()).includes(BAR.finish[lang]), `${lang}: bar label is not "${BAR.finish[lang]}" on the last step`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/bar-finish-${lang}-390.png` });

  await completeAndLand(page, '/course/complete', lang, lang === 'es');
  await page.waitForLoadState('networkidle');
  const body = await page.locator('main, body').first().innerText();
  expect(body.includes(FINISH.changedLabel[lang]), `${lang}: /course/complete has no "Has anything changed?"`);
  expect(body.includes(impression), `${lang}: /course/complete doesn't show the first impression`);
  for (const id of ['yes', 'not-yet', 'no'] as const) {
    expect((await page.locator(`a[data-door="${id}"][href="${OFFER(lang)}#${id}"]`).count()) === 1, `${lang}: door ${id} missing (no link to ${OFFER(lang)}#${id})`);
    expect(body.includes(DOORS[id].label[lang]), `${lang}: door ${id} label missing`);
  }
  const reflect = page.locator('[data-reflection="course:changed"]');
  await reflect.fill(`Changed ${lang}`);
  await reflect.blur();
  await page.waitForTimeout(2500);
  await page.reload();
  expect((await page.locator('[data-reflection="course:changed"]').inputValue()) === `Changed ${lang}`, `${lang}: the reflection didn't save`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow <= 0, `${lang}: /course/complete scrolls sideways by ${overflow}px at 390`);

  await page.locator('a[data-door="not-yet"]').click();
  await page.waitForURL((u) => u.pathname === OFFER(lang) && u.hash === '#not-yet', { timeout: 30_000 }).catch(() => failures.push(`${lang}: Not yet door didn't open ${OFFER(lang)}#not-yet (at ${page.url()})`));
  const htmlLang = (await page.locator('html').getAttribute('lang')) ?? '';
  expect(htmlLang.startsWith(HTML_LANG[lang]), `${lang}: the offer page is not in the reader's language (html lang="${htmlLang}")`);
  for (const id of ['yes', 'not-yet', 'no']) expect((await page.locator(`section#${id}`).count()) === 1, `${lang}: offer page has no #${id}`);
  await ctx.close();
}

// Desktop: the last study lesson lands on /study/complete.
{
  const ctx = await context(browser, 'en');
  const page = await ctx.newPage();
  await signUp(page, 'study', '/study/1');
  const last = await page.evaluate(async (base) => {
    const html = await (await fetch(`${base}/study`)).text();
    // The last stop on the path, in course order (a lesson's number is its id, not its place: 20 sits before 16).
    return [...html.matchAll(/data-stop="(\d+)"/g)].map((m) => Number(m[1])).at(-1);
  }, BASE);
  // /study is On Its Own Terms (lessons 1 to 14); the kinds of writing are courses of their own.
  expect(last === 14, `study: the last stop of On Its Own Terms should be 14 (Reflect), got ${last}`);
  // A new learner meets a kinds lesson locked until On Its Own Terms is done, pointed back to lesson 1.
  await page.goto(`${BASE}/study/19`);
  await page.waitForLoadState('networkidle');
  const lock = page.locator('[aria-label$="opens after On Its Own Terms"]');
  expect((await lock.count()) === 1, 'study: /study/19 should show the course lock to a new learner');
  expect((await lock.locator('a[href="/study/1"]').count()) === 1, 'study: the lock on /study/19 should point to lesson 1');
  expect((await page.locator('#notebook').count()) === 0, 'study: a locked lesson still shows its notebook');
  await page.goto(`${BASE}/study/${last}`);
  await page.waitForLoadState('networkidle');
  await completeAndLand(page, '/study/complete', 'en', false);
  await ctx.close();
}
await browser.close();

if (failures.length) {
  console.error(`Finish check failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`Finish OK in ${LANGS.join(', ')}: bar walks the steps then Finish; S13 lands on /course/complete after the done state (no scale under reduced motion); first impression read back; doors open #yes/#not-yet/#no; last On Its Own Terms lesson (14) lands on /study/complete, and 19 is locked for a new learner.`);
