/**
 * App shell check (Playwright): the phone tab bar and the desktop Learn menu.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run check:shell
 *
 * - At 390px the tab bar shows (signed out and signed in); at 1280px and on a lesson page it doesn't,
 *   and the lesson page keeps its own bar plus a way back to the course.
 * - Every tab target, and every link in the Learn and You sheets, answers 200. A member's You tab
 *   is a link to /you (their own page), not a sheet.
 * - Talk to someone is one tap away on every width, signed out too.
 * - Learn opens and closes from the keyboard (Enter / Space / Escape, focus returns to the button).
 * - Members see the header Continue everywhere except home (which has its own Continue card).
 * - The bar never covers the end of a page or a form's submit button.
 * - The desktop header fits at 1024 and 1280 in EN, ES and PT, signed out and in.
 * - The ⌘K palette keeps its height while typing and a bare "/" doesn't open it (F147, F184).
 * - Create account returns to the page it was clicked on (F168).
 * - The header shows the name alone, with no mark beside it, at every width from 320 up (F145, and
 *   Irwin 2026-12-23: the mark next to the name was redundant). On a phone's lesson page the way back
 *   to the course stands in its place and no empty home link is left behind. The footer shows the
 *   name alone too.
 *
 * Signs up a throwaway account on whatever database the server uses, so run it against a local
 * server only (BASE defaults to http://localhost:3417 and anything else is refused).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright';

// The Learn menu's totals come from the content, so the check counts the same files.
const SESSIONS = readdirSync('content/course').filter((f) => /^session-\d+\.md$/.test(f)).length;
// The Learn menu counts On Its Own Terms: the lessons in Parts 0 to 4 (src/lib/study-tracks.ts).
const LESSONS = readdirSync('content/study')
  .filter((f) => /^lesson-\d+\.md$/.test(f))
  .filter((f) => /^part:\s*(start|observe|investigate|interpret|reflect)\s*$/m.test(readFileSync(`content/study/${f}`, 'utf8'))).length;

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:shell runs against a local server only, not ${BASE}`);

const failures: string[] = [];
const expect = (ok: boolean, what: string) => {
  if (!ok) failures.push(what);
};

async function status(page: Page, href: string) {
  const res = await page.request.get(new URL(href, BASE).toString());
  return res.status();
}

async function hrefs(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((els) => els.map((e) => e.getAttribute('href')).filter((h): h is string => !!h));
}

/** Tab bar at 390: visible, five targets, every link (tabs and sheets) answers 200. */
async function phone(page: Page, who: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + '/', { waitUntil: 'load' });
  const bar = page.locator('nav.tabbar');
  expect(await bar.isVisible(), `${who} 390 /: tab bar should be visible`);
  expect((await bar.locator('.tab').count()) === 5, `${who} 390: tab bar should have five tabs`);
  for (const box of await bar.locator('.tab').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect)))
    expect(box.height >= 44 && box.width >= 44, `${who} 390: a tab is smaller than 44px (${Math.round(box.width)}x${Math.round(box.height)})`);
  expect((await bar.getAttribute('aria-label')) !== null, `${who} 390: tab bar nav needs a label`);

  const targets = new Set(await hrefs(page, 'nav.tabbar a'));
  // A member's You tab is a link to their own page (/you); a visitor's opens the You sheet.
  if (who === 'signed in') {
    expect((await bar.locator('.tab').nth(4).getAttribute('href')) === '/you', 'signed in 390: the You tab should link to /you');
    expect((await page.locator('dialog#sheet-you').count()) === 0, 'signed in 390: members have no You sheet (the tab goes to /you)');
  }
  for (const sheet of who === 'signed in' ? ['sheet-learn'] : ['sheet-learn', 'sheet-you']) {
    const i = sheet === 'sheet-learn' ? 1 : 4;
    await bar.locator('.tab').nth(i).click();
    const dialog = page.locator(`dialog#${sheet}`);
    await dialog.waitFor({ state: 'visible' });
    for (const h of await hrefs(page, `dialog#${sheet} a`)) targets.add(h);
    if (sheet === 'sheet-you') {
      const you = await hrefs(page, 'dialog#sheet-you a');
      expect(you.includes('/talk'), `${who}: the You sheet should offer Talk to someone`);
      if (who === 'signed out') expect(you.some((h) => h.startsWith('/signin')) && you.some((h) => h.startsWith('/signup')), 'signed out: the You sheet should offer Sign in and Create account');
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
  }
  for (const href of targets) {
    const s = await status(page, href);
    expect(s === 200, `${who} 390: ${href} answered ${s}`);
  }
  expect(await page.locator('header a.talk-btn[href="/talk"]').isVisible(), `${who} 390: Talk to someone should be in the top bar`);

  // The end of the page is never under the bar.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(150);
  const covered = await page.evaluate(() => {
    const bar = document.querySelector('nav.tabbar ul')!.getBoundingClientRect();
    const links = [...document.querySelectorAll('footer a')];
    const last = links[links.length - 1]!.getBoundingClientRect();
    return last.bottom > bar.top;
  });
  expect(!covered, `${who} 390: the tab bar covers the end of the footer`);

  // The lesson page: no tab bar, its own bar, and a way back.
  await page.goto(BASE + '/course/1', { waitUntil: 'load' });
  expect((await page.locator('nav.tabbar').count()) === 0, `${who} 390 /course/1: tab bar should be hidden`);
  expect(await page.locator('.lesson-bar').isVisible(), `${who} 390 /course/1: the lesson bar should stay`);
  expect(await page.locator('header a[data-reader-back][href="/course"]').isVisible(), `${who} 390 /course/1: the top bar should link back to the course`);
  // The back link stands where the name was; the home link is gone whole, not left empty.
  expect(!(await page.locator('header a[data-home]').isVisible()), `${who} 390 /course/1: the home link should give its place to the back link`);
}

async function submitClear(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + '/signin', { waitUntil: 'load' });
  const submit = page.locator('main form button:not([type=button])').last();
  await submit.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  const overlap = await page.evaluate(() => {
    const bar = document.querySelector('nav.tabbar ul')?.getBoundingClientRect();
    const btns = [...document.querySelectorAll('main form button:not([type=button])')];
    const b = btns[btns.length - 1]!.getBoundingClientRect();
    return !!bar && b.bottom > bar.top && b.top < bar.bottom;
  });
  expect(!overlap, 'signed out 390 /signin: the tab bar covers the submit button');
}

/** Desktop: no tab bar, and Learn works from the keyboard. */
async function desktop(page: Page, who: string) {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto(BASE + '/', { waitUntil: 'load' });
  expect(!(await page.locator('nav.tabbar').isVisible()), `${who} 1280: tab bar should be hidden`);
  expect(await page.locator('header a.talk-btn[href="/talk"]').isVisible(), `${who} 1280: Talk to someone should be in the header`);
  const learn = page.locator('header nav button[aria-expanded]');
  const panel = page.locator(`#${await learn.getAttribute('aria-controls')}`.replace(/:/g, '\\:'));
  await learn.focus();
  await page.keyboard.press('Enter');
  expect((await learn.getAttribute('aria-expanded')) === 'true' && (await panel.isVisible()), `${who} 1280: Enter should open Learn`);
  const links = await panel.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  expect(['/course', '/study', '/practices'].every((h) => links.includes(h)), `${who} 1280: Learn should list the course, Reading the Bible Well and Practices (got ${links.join(', ')})`);
  if (who === 'signed in') expect(new RegExp(`\\d+ of ${SESSIONS}\\b`).test((await panel.innerText()) ?? '') && new RegExp(`\\d+ of ${LESSONS}\\b`).test(await panel.innerText()), `signed in 1280: Learn should show "x of ${SESSIONS}" and "x of ${LESSONS}"`);
  await page.keyboard.press('Tab');
  expect(await panel.evaluate((p) => p.contains(document.activeElement)), `${who} 1280: Tab should move into the Learn panel`);
  await page.keyboard.press('Escape');
  expect((await learn.getAttribute('aria-expanded')) === 'false' && !(await panel.isVisible()), `${who} 1280: Escape should close Learn`);
  expect(await learn.evaluate((b) => b === document.activeElement), `${who} 1280: Escape should return focus to Learn`);
  await page.keyboard.press('Space');
  expect(await panel.isVisible(), `${who} 1280: Space should open Learn`);
  await page.keyboard.press('Escape');
  for (const href of [...links, '/study/words', '/questions', '/library']) {
    const s = await status(page, href!);
    expect(s === 200, `${who} 1280: ${href} answered ${s}`);
  }
  // Members: the header's Continue is there on every page but home, which has its own Continue card.
  if (who === 'signed in') {
    expect((await page.locator('header [data-header-continue]').count()) === 0, 'signed in 1280 /: the header Continue should be hidden on home');
    await page.goto(BASE + '/questions', { waitUntil: 'load' });
    expect(await page.locator('header [data-header-continue]').isVisible(), 'signed in 1280 /questions: the header Continue should show');
  }
  // The lesson page at desktop width: no tab bar either.
  await page.goto(BASE + '/course/1', { waitUntil: 'load' });
  expect(!(await page.locator('nav.tabbar').isVisible()), `${who} 1280 /course/1: tab bar should be hidden`);
}

/** The header fits at laptop widths in every language: no sideways scroll, nothing past the bar. */
async function headerFits(page: Page, who: string) {
  for (const lang of ['en', 'es', 'pt']) {
    await page.context().addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    for (const width of [1024, 1280]) {
      await page.setViewportSize({ width, height: 860 });
      for (const path of ['/', '/questions']) {
        await page.goto(BASE + path, { waitUntil: 'load' });
        const o = await page.evaluate(() => {
          const W = document.documentElement.clientWidth;
          const bar = document.querySelector('header .glass-strong')!.getBoundingClientRect();
          const out = [...document.querySelectorAll<HTMLElement>('header .glass-strong *')]
            .filter((e) => e.offsetParent !== null && !e.closest('[hidden], dialog') && e.getBoundingClientRect().right > bar.right + 0.5)
            .map((e) => e.tagName.toLowerCase() + ' ' + (e.textContent ?? '').trim().slice(0, 30));
          return { sw: document.documentElement.scrollWidth, W, out: out.slice(0, 3), wraps: [...document.querySelectorAll<HTMLElement>('header nav a, header nav button')].filter((e) => e.getBoundingClientRect().height > 40).map((e) => e.textContent) };
        });
        expect(o.sw <= o.W, `${who} ${lang} ${width} ${path}: page is ${o.sw}px wide (viewport ${o.W})`);
        expect(o.out.length === 0, `${who} ${lang} ${width} ${path}: header content spills past the bar: ${o.out.join(' | ')}`);
        expect(o.wraps.length === 0, `${who} ${lang} ${width} ${path}: nav items wrap: ${o.wraps.join(' | ')}`);
        expect(await page.locator('header a[data-home] [data-wordmark]').isVisible(), `${who} ${lang} ${width} ${path}: the name should show in the desktop header`);
      }
    }
  }
  await page.context().addCookies([{ name: 'enc_lang', value: 'en', url: BASE }]);
}

/**
 * The ⌘K palette (F147, F184): typing a search keeps the list where it is (no collapse to
 * "Searching…" on every key), and a bare "/" no longer opens it.
 */
async function palette(page: Page, who: string) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE + '/questions', { waitUntil: 'load' });
  const input = page.locator('input[role=combobox]');
  const cmdK = process.platform === 'darwin' ? 'Meta+k' : 'Control+k';
  // ⌘K until it opens: proves the page is hydrated (the key listener is attached) before testing "/".
  for (let i = 0; i < 40 && !(await input.isVisible()); i++) {
    await page.keyboard.press(cmdK);
    await page.waitForTimeout(250);
  }
  expect(await input.isVisible(), `${who}: ⌘K should open search`);
  await page.keyboard.press('Escape');
  await page.locator('main').first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.keyboard.press('/');
  await page.waitForTimeout(200);
  expect(!(await input.isVisible()), `${who}: a bare "/" should not open search (WCAG 2.1.4)`);
  await page.keyboard.press(cmdK);
  await input.waitFor({ state: 'visible' });
  const list = page.locator('[data-palette-list]');
  await input.pressSequentially('forg', { delay: 30 });
  await page.waitForFunction(() => /Results/.test(document.querySelector('[data-palette-list] .kicker')?.textContent ?? ''), null, { timeout: 15_000 });
  const settled = (await list.boundingBox())!.height;
  // Keep typing; sample the list height every frame while the newer queries are in flight.
  await page.evaluate(() => {
    const el = document.querySelector('[data-palette-list]') as HTMLElement;
    (window as unknown as { __h: number[] }).__h = [];
    const tick = () => {
      (window as unknown as { __h: number[] }).__h.push(el.getBoundingClientRect().height);
      if ((window as unknown as { __h: number[] }).__h.length < 90) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await input.pressSequentially('ive', { delay: 60 });
  await page.waitForTimeout(1200);
  const sampled = await page.evaluate(() => (window as unknown as { __h: number[] }).__h);
  const low = Math.min(...sampled);
  expect(low >= settled - 1, `${who}: the palette list shrank while typing (${Math.round(settled)}px settled, ${Math.round(low)}px at its lowest)`);
  const active = await page.locator('[role=option][aria-selected=true]').count();
  expect(active === 1, `${who}: one palette row should stay highlighted after typing`);
  await page.keyboard.press('Escape');
}

/**
 * "Create free account" comes back to the page it was clicked on (F168). The phone header shows the
 * name (F145), alone: no mark beside it, and room left before search, down to 320px.
 */
async function signupAndWordmark(page: Page) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE + '/questions/trinity', { waitUntil: 'load' });
  const href = await page.locator('header a[href^="/signup"]').first().getAttribute('href');
  expect(href === '/signup?next=%2Fquestions%2Ftrinity', `signed out: header Create account should return to the page (got ${href})`);
  for (const lang of ['en', 'es', 'pt']) {
    await page.context().addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(BASE + '/questions', { waitUntil: 'load' });
      const home = page.locator('header a[data-home]');
      expect(await home.locator('[data-wordmark]').isVisible(), `${lang} ${width}: the wordmark should show in the phone header`);
      expect((await home.locator('svg').count()) === 0, `${lang} ${width}: the header shows the name alone, no mark beside it`);
      const o = await page.evaluate(() => {
        const word = document.querySelector('header a[data-home] [data-wordmark]')!.getBoundingClientRect();
        const next = document.querySelector('header .header-row > .ml-auto')!.getBoundingClientRect();
        const bar = document.querySelector('header .glass-strong')!.getBoundingClientRect();
        // Wherever the name is written out (header, footer), nothing is drawn beside it.
        const beside = [...document.querySelectorAll('[data-wordmark]')].filter((w) => w.parentElement!.querySelector('svg')).length;
        const foot = document.querySelector('footer [data-wordmark]')?.getBoundingClientRect();
        return { sw: document.documentElement.scrollWidth, room: next.left - word.right, over: next.right - bar.right, beside, foot: !!foot && foot.width > 0 };
      });
      expect(o.foot, `${lang} ${width}: the footer should show the name`);
      expect(o.beside === 0, `${lang} ${width}: a mark sits beside the name in ${o.beside} place(s); the name stands alone`);
      expect(o.sw <= width, `${lang} ${width}: page is ${o.sw}px wide with the wordmark`);
      expect(o.room >= 4, `${lang} ${width}: the wordmark runs into search (${Math.round(o.room)}px between them)`);
      // Found 2026-12-23: at 320 the name pushed Sign in past the end of the bar while the page stayed 320 wide.
      expect(o.over <= 0.5, `${lang} ${width}: Sign in spills ${Math.round(o.over)}px past the end of the bar`);
    }
  }
  await page.context().addCookies([{ name: 'enc_lang', value: 'en', url: BASE }]);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ hasTouch: true });
const page = await ctx.newPage();
await phone(page, 'signed out');
await submitClear(page);
await desktop(page, 'signed out');
await headerFits(page, 'signed out');
await palette(page, 'signed out');
await signupAndWordmark(page);
// A fresh account for this run, on the local database.
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/signup?next=/account`);
await page.fill('input[name=name]', 'Shell Check');
await page.fill('input[name=email]', `shell-${Date.now()}@example.test`);
await page.fill('input[name=password]', `shell-check-${Date.now()}`);
await page.check('input[name=consent]');
await Promise.all([page.waitForURL((u) => u.pathname === '/account'), page.locator('form button[class*=btn]').last().click()]);
await phone(page, 'signed in');
await desktop(page, 'signed in');
await headerFits(page, 'signed in');
await palette(page, 'signed in');
await browser.close();

if (failures.length) {
  console.error(`App shell check failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('App shell OK: tab bar at 390 (hidden at 1280 and on lessons), every target 200, Talk one tap away, Learn by keyboard.');
