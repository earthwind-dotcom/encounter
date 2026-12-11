/**
 * End-to-end check of the index pages (/questions, /library, /practices), layout L5:
 * - filter by theme: a chip shows only its group, hides the featured picks, says "Showing n of N"
 *   and keeps the filter in the address;
 * - search within: the box asks the ⌘K index for this page only; a miss shows the empty state and
 *   "Clear filters" brings everything back;
 * - a visitor has no "for my session"; a member who finished Sessions 1 and 2 gets "For Session 3",
 *   which keeps exactly the entries linked to Session 3 (questions and the session's practice);
 * - member state: a question marked done reads "Read" and counts in "n of N read";
 * - phone: the chips scroll inside their own row and the page never scrolls sideways;
 * - axe (axe-core, a devDependency) finds no WCAG A/AA violations, light and dark, EN and ES.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run e2e:indexes
 *
 * Signs up a throwaway account, so it runs against a local server only.
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { chromium, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`e2e:indexes runs against a local server only, not ${BASE}`);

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
    const r = await window.axe.run(document.querySelector('main') ?? document, { runOnly: ['wcag2a', 'wcag2aa'] });
    return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')})`);
  });
  expect(violations.length === 0, `${where}: axe violations: ${violations.join('; ')}`);
}

/** Hrefs of the entries that show right now. */
const shown = (page: Page) => page.locator('[data-item]:not([hidden])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.href ?? ''));
const status = async (page: Page) => ((await page.locator('.catalog-bar [role=status]').textContent()) ?? '').trim();
const settle = (page: Page) => page.waitForTimeout(450);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();

// ---------- visitor: /questions ----------
await page.goto(`${BASE}/questions`, { waitUntil: 'networkidle' });
const total = (await shown(page)).length;
expect(total >= 20, `visitor /questions: expected the whole index, saw ${total}`);
expect((await page.locator('[data-feature]:not([hidden])').count()) === 1, 'visitor /questions: the featured picks show with no filter on');
expect((await page.locator('.catalog-mine').count()) === 0, 'visitor /questions: no "for my session" for a visitor');
expect((await page.locator('.evidence').first().count()) === 1, 'visitor /questions: the confidence summary is on the page');

// Filter by theme.
await page.getByRole('button', { name: /^History/ }).click();
await settle(page);
const history = await shown(page);
const historyGroups = await page.locator('[data-item]:not([hidden])').evaluateAll((els) => [...new Set(els.map((e) => (e as HTMLElement).dataset.group))]);
expect(history.length > 0 && history.length < total, `visitor /questions: History should narrow the list (saw ${history.length} of ${total})`);
expect(historyGroups.length === 1 && historyGroups[0] === 'history', `visitor /questions: History shows only history entries, saw ${historyGroups.join(',')}`);
expect((await page.locator('[data-feature]:not([hidden])').count()) === 0, 'visitor /questions: the featured picks step aside while filtering');
expect((await page.locator('[data-section]:not([hidden])').count()) === 1, 'visitor /questions: only the History section shows');
expect((await status(page)).includes(`Showing ${history.length} of ${total}`), `visitor /questions: status should say "Showing ${history.length} of ${total}", says "${await status(page)}"`);
expect(new URL(page.url()).searchParams.get('theme') === 'history', 'visitor /questions: the theme is kept in the address');
expect((await page.getByRole('button', { name: /^History/ }).getAttribute('aria-pressed')) === 'true', 'visitor /questions: the History chip is pressed');
await page.getByRole('button', { name: /^All/ }).click();
await settle(page);
expect((await shown(page)).length === total, 'visitor /questions: All brings everything back');

// The address restores a filter.
await page.goto(`${BASE}/questions?theme=the-bible`, { waitUntil: 'networkidle' });
await settle(page);
const bible = await page.locator('[data-item]:not([hidden])').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.group));
expect(bible.length > 0 && bible.every((g) => g === 'the-bible'), 'visitor /questions?theme=the-bible: arrives filtered');

// Search within.
await page.goto(`${BASE}/questions`, { waitUntil: 'networkidle' });
const box = page.getByRole('searchbox', { name: /Search within Hard Questions/ });
await box.fill('resurrection');
await page.waitForFunction(() => document.querySelector('.catalog-bar [role=status]')?.textContent?.includes('Showing'));
await settle(page);
const found = await shown(page);
expect(found.includes('/questions/resurrection'), `visitor /questions: searching "resurrection" finds it (saw ${found.join(', ')})`);
expect(found.length < total && found.every((h) => h.startsWith('/questions/')), 'visitor /questions: search keeps only matching questions');
await box.fill('xyzzyqq');
await page.locator('[data-catalog-empty]').waitFor({ timeout: 5000 }).catch(() => {});
expect((await page.locator('[data-catalog-empty]').count()) === 1, 'visitor /questions: a search with no match shows the empty state');
expect(((await page.locator('[data-catalog-empty]').textContent()) ?? '').includes('xyzzyqq'), 'visitor /questions: the empty state names the search');
await page.getByRole('button', { name: 'Clear filters' }).click();
await settle(page);
expect((await shown(page)).length === total && (await box.inputValue()) === '', 'visitor /questions: Clear filters brings everything back');
await axe(page, 'visitor /questions');

// ---------- visitor: /library and /practices ----------
await page.goto(`${BASE}/library`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /^Roots/ }).click();
await settle(page);
const roots = await shown(page);
expect(roots.length > 0 && roots.every((h) => h.startsWith('/library/roots/')), 'visitor /library: the Roots chip keeps only Roots');
await page.getByRole('button', { name: /^All/ }).click();
await page.getByRole('searchbox', { name: /Search within the Library/ }).fill('praus');
await page.waitForFunction(() => document.querySelector('.catalog-bar [role=status]')?.textContent?.includes('Showing'));
await settle(page);
expect((await shown(page)).includes('/library/roots/praus'), 'visitor /library: searching "praus" finds the Roots entry');
await page.getByRole('searchbox', { name: /Search within the Library/ }).fill('');
await settle(page);
await axe(page, 'visitor /library');

await page.goto(`${BASE}/practices`, { waitUntil: 'networkidle' });
expect((await page.locator('.goes-badly').count()) >= 8, 'visitor /practices: every practice card shows "If it goes badly"');
expect((await page.locator('.time-badge').count()) >= 8, 'visitor /practices: every practice card shows its time');
await axe(page, 'visitor /practices');

// ---------- member: finish Sessions 1 and 2, so Session 3 is theirs ----------
await page.goto(`${BASE}/signup?next=/`);
await page.fill('input[name=name]', 'Index Check');
await page.fill('input[name=email]', `index-${Date.now()}@example.test`);
await page.fill('input[name=password]', `index-check-${Date.now()}`);
await page.check('input[name=consent]');
await Promise.all([page.waitForURL((u) => u.pathname === '/'), page.locator('form button[class*=btn]').last().click()]);
for (const n of [1, 2]) {
  await page.goto(`${BASE}/course/${n}`);
  const end = page.locator('section[aria-label^="End of session"]');
  await end.scrollIntoViewIfNeeded();
  await Promise.all([page.waitForURL((u) => u.pathname === `/course/${n + 1}`), end.getByRole('button', { name: /Done, next session/ }).click()]);
}

// Mark one question read.
await page.goto(`${BASE}/questions/trinity`);
await page.getByRole('button', { name: 'Mark as done' }).first().click();
await page.waitForTimeout(800);

await page.goto(`${BASE}/questions`, { waitUntil: 'networkidle' });
const mine = page.locator('.catalog-mine');
expect((await mine.count()) === 1 && ((await mine.textContent()) ?? '').includes('For Session 3'), 'member /questions: "For Session 3" is offered');
expect(((await page.locator('[data-feature]').textContent()) ?? '').includes('Session 3'), 'member /questions: the featured pick is the one Session 3 raises');
expect(((await page.locator('main').textContent()) ?? '').includes('1 of'), 'member /questions: "1 of N read" counts the question they finished');
expect((await page.locator('[data-item][data-href="/questions/trinity"][data-done="1"]').count()) === 1, 'member /questions: the finished question is marked read');
expect(((await page.locator('[data-item][data-href="/questions/trinity"]').textContent()) ?? '').includes('Read'), 'member /questions: "Read" in words on the finished question');
const mineCount = Number(((await mine.locator('.catalog-chip-n').textContent()) ?? '0').trim());
await mine.click();
await settle(page);
const forSession = await shown(page);
expect(forSession.length === mineCount && mineCount > 0, `member /questions: "For Session 3" shows its ${mineCount} questions (saw ${forSession.length})`);
for (const href of forSession) {
  const tags = await page.locator(`[data-item][data-href="${href}"] .session-tag`).allTextContents();
  expect(tags.some((t) => t.trim() === 'Session 3'), `member /questions: ${href} is linked to Session 3`);
}
expect(new URL(page.url()).searchParams.get('mine') === '1', 'member /questions: "for my session" is kept in the address');
// Combined with a theme that has none of them: the empty state, not a blank page.
await page.getByRole('button', { name: /^The church/ }).click();
await settle(page);
expect((await page.locator('[data-catalog-empty]').count()) === 1, 'member /questions: For Session 3 + The church shows the empty state');
await page.getByRole('button', { name: 'Clear filters' }).click();
await settle(page);
await axe(page, 'member /questions');

await page.goto(`${BASE}/practices`, { waitUntil: 'networkidle' });
await page.locator('.catalog-mine').click();
await settle(page);
expect(JSON.stringify(await shown(page)) === JSON.stringify(['/practices/silence-after-reading']), `member /practices: "For Session 3" keeps Session 3's practice (saw ${(await shown(page)).join(', ')})`);
await axe(page, 'member /practices');

// Dark theme: the same pages keep AA contrast.
await page.emulateMedia({ colorScheme: 'dark' });
await page.evaluate(() => localStorage.setItem('enc-theme', 'dark'));
for (const path of ['/questions', '/library', '/practices']) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
  await axe(page, `member ${path} (dark)`);
}
await page.evaluate(() => localStorage.removeItem('enc-theme'));
await page.emulateMedia({ colorScheme: 'light' });

// Spanish.
await ctx.addCookies([{ name: 'enc_lang', value: 'es', url: BASE }]);
await page.goto(`${BASE}/questions`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /^Historia/ }).click();
await settle(page);
expect((await status(page)).startsWith('Mostrando'), `member /questions (es): status in Spanish, saw "${await status(page)}"`);
expect(((await page.locator('.catalog-mine').textContent()) ?? '').includes('Para la sesión 3'), 'member /questions (es): "Para la sesión 3"');
await axe(page, 'member /questions (es)');

// Phone: the chips scroll inside their row; the page doesn't.
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const p2 = await phone.newPage();
for (const path of ['/questions', '/library', '/practices']) {
  await p2.goto(`${BASE}${path}`, { waitUntil: 'networkidle' });
  const m = await p2.evaluate(() => {
    const row = document.querySelector<HTMLElement>('.catalog-chips')!;
    const bar = document.querySelector<HTMLElement>('.catalog-chips button:last-child')!.getBoundingClientRect();
    return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, rowScrolls: row.scrollWidth > row.clientWidth, overflowX: getComputedStyle(row).overflowX, lastTop: bar.top, firstTop: row.querySelector('button')!.getBoundingClientRect().top };
  });
  expect(m.page <= 0, `390px ${path}: the page scrolls sideways by ${m.page}px`);
  expect(m.overflowX === 'auto' && m.lastTop === m.firstTop, `390px ${path}: the chips keep to one scrolling row`);
}
await phone.close();

await browser.close();
if (failures.length) {
  console.error(`e2e:indexes failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`e2e:indexes passed: theme chips, address, search-within + empty state, member "For Session 3" on questions and practices, read state, phone chip row, axe clean on ${axeRuns} page views.`);
