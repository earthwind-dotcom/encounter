/**
 * Autosave check: words written offline survive a reload and save once the connection is back.
 * Also checks the signed-out and too-long notices, on a page note and on a notebook answer.
 *
 *   npm run build && PGLITE_DIR=<tmp dir> npx next start -p 3417 &   then   npm run check:autosave
 *
 * Signs up a throwaway account on whatever database the server uses, so run it against a local
 * server only (BASE defaults to http://localhost:3417 and anything else is refused).
 * SHOTS=<dir> also saves phone and desktop screenshots of each notice.
 */
import { chromium, type BrowserContext, type Locator, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:autosave runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS;

const failures: string[] = [];
function check(ok: boolean, what: string) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
}

async function signUp(page: Page, tag: string) {
  await page.goto(`${BASE}/signup?next=/account`);
  await page.fill('input[name=name]', 'Autosave Check');
  await page.fill('input[name=email]', `autosave-${tag}-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `autosave-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/account'), page.locator('form button[class*=btn]').last().click()]);
}

const drafts = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('enc-draft:')));

async function shot(page: Page, name: string, box: Locator) {
  if (!SHOTS) return;
  await box.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -120));
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** Type offline, reload (offline, then online), expect the words back and then saved on the server. */
async function offlineRoundTrip(ctx: BrowserContext, first: Page, url: string, pick: (p: Page) => Locator, label: string, width: number): Promise<Page> {
  let page = first;
  const box = () => pick(page);
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  const words = `Written offline on ${label}, ${Date.now()}.`;
  await ctx.setOffline(true);
  // Chromium drops its offline emulation for a moment while a page unloads (navigator.onLine turns
  // true and a save slips out past both setOffline and request routing), which a phone with no
  // signal would not do. So this page's fetch is cut off too: every save from it fails, as offline.
  await page.evaluate(() => {
    window.fetch = () => Promise.reject(new TypeError('Failed to fetch'));
  });
  await box().click();
  await box().pressSequentially(words, { delay: 5 });
  await page.waitForSelector('.autosave-notice[data-kind="warn"]', { timeout: 15_000 });
  check((await drafts(page)).length === 1, `${label} @${width}: a draft is kept on the device while offline`);
  await shot(page, `${label}-offline-${width}`, box());
  // The reload itself fails offline (the browser's error page), like a phone with no signal.
  await page.reload().catch(() => {});
  // Chrome's error page reloads itself when the network returns (which would save the words
  // before this check looks). Close that tab while still offline and reopen the page in a new one.
  await page.close();
  await ctx.setOffline(false);
  page = await ctx.newPage();
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  check((await box().inputValue()) === words, `${label} @${width}: the words are restored after the reload`);
  await page.locator('.autosave-chip[data-status="saved"]').first().waitFor({ timeout: 15_000 });
  check((await drafts(page)).length === 0, `${label} @${width}: the draft is removed once the server confirms`);
  // Proof it reached the server: no local copy, fresh load.
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  check((await box().inputValue()) === words, `${label} @${width}: the server has the words`);
  await shot(page, `${label}-saved-${width}`, box());
  return page;
}

async function tooLong(page: Page, url: string, pick: (p: Page) => Locator, label: string, width: number) {
  const box = () => pick(page);
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await box().fill('x'.repeat(20_005));
  const notice = page.locator('.autosave-notice[data-kind="danger"]').first();
  await notice.waitFor({ timeout: 5000 });
  check(/5 characters over/.test(await notice.innerText()), `${label} @${width}: too long says by how much`);
  await shot(page, `${label}-too-long-${width}`, box());
  await box().fill('');
  await box().blur();
}

async function signedOut(ctx: BrowserContext, page: Page, url: string, pick: (p: Page) => Locator, label: string, width: number) {
  const box = () => pick(page);
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  const cookies = await ctx.cookies();
  await ctx.clearCookies();
  await box().click();
  await box().pressSequentially('After the session ended.', { delay: 5 });
  const notice = page.locator('.autosave-notice[data-kind="danger"]').first();
  await notice.waitFor({ timeout: 15_000 });
  check((await notice.innerText()).includes('Copy your text, then sign in'), `${label} @${width}: signed out says copy, then sign in`);
  check((await drafts(page)).length === 1, `${label} @${width}: the draft is kept for after signing back in`);
  await shot(page, `${label}-signed-out-${width}`, box());
  await ctx.addCookies(cookies);
  // Back with a session: the draft comes back and saves.
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  check((await box().inputValue()) === 'After the session ended.', `${label} @${width}: signed back in, the draft is restored`);
  await page.locator('.autosave-chip[data-status="saved"]').first().waitFor({ timeout: 15_000 });
  await box().fill('');
  await box().blur();
  await page.locator('.autosave-chip[data-status="saved"]').first().waitFor({ timeout: 15_000 });
}

const browser = await chromium.launch();
for (const width of [390, 1280]) {
  const phone = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone });
  let page = await ctx.newPage();
  await signUp(page, String(width));

  // A page note (questions, practices, course lessons and articles share this box).
  const noteUrl = '/questions/trinity';
  const note = (p: Page) => p.locator('textarea[id^="note-"]');
  page = await offlineRoundTrip(ctx, page, noteUrl, note, 'note', width);
  await tooLong(page, noteUrl, note, 'note', width);
  await signedOut(ctx, page, noteUrl, note, 'note', width);

  // A notebook answer: start a study first.
  await page.goto(`${BASE}/study/1`, { waitUntil: 'networkidle' });
  await page.locator('.passage-option').first().click();
  await page.locator('#notebook button[type=submit]').click();
  await page.locator('#notebook textarea').first().waitFor({ timeout: 15_000 });
  const answer = (p: Page) => p.locator('#notebook textarea').first();
  page = await offlineRoundTrip(ctx, page, '/study/1', answer, 'notebook', width);
  await tooLong(page, '/study/1', answer, 'notebook', width);

  // Signing out leaves no one's words on the device.
  await page.goto(`${BASE}/account`, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.setItem('enc-draft:0:note:test', JSON.stringify({ body: 'private', at: 1 })));
  await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('#device form[data-clears-drafts] button').click()]);
  check((await drafts(page)).length === 0, `@${width}: signing out removes every draft on the device`);

  const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  check(!wide, `@${width}: no sideways scroll`);
  await ctx.close();
}
await browser.close();

if (failures.length) {
  console.error(`\n${failures.length} autosave check(s) failed`);
  process.exit(1);
}
console.log('\nAutosave: every check passed.');
