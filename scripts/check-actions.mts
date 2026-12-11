/**
 * Server actions settle, and 404s are drawn on the server: a production-build check.
 *
 * 1. Real 404s without JavaScript: an unknown question and an unknown join code answer 404 with
 *    the not-found heading in the HTML itself (not an empty shell drawn later), and noindex.
 * 2. Every key server action finishes in a real browser: the button stops being busy and the
 *    result shows within SETTLE_MS, without a reload. Start a group and Join by code revalidate a
 *    page under a loading.tsx; on Next 16.2 that update could stay suspended for good (a lost
 *    React ping while the action's response was still streaming, vercel/next.js#98303), which is
 *    why the button hung. It only showed with a little network latency, so this check emulates a
 *    phone connection (LAT ms, default 150) and repeats each action ROUNDS times.
 *
 *   ADMIN_EMAILS=join-leader@example.test PGLITE_DIR=$(mktemp -d) npx next start -p 3418 &
 *   BASE=http://localhost:3418 npm run check:actions
 *
 * ADMIN_EMAILS makes the leader an admin so it may start groups (the same account check:join
 * uses). Local servers only: it signs up throwaway accounts.
 */
import { chromium, type BrowserContext, type Locator, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:3418';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:actions runs against a local server only, not ${BASE}`);
const LEADER = process.env.JOIN_LEADER ?? 'join-leader@example.test';
const PASSWORD = 'join-check-password';
const LAT = Number(process.env.LAT ?? 150);
const ROUNDS = Number(process.env.ROUNDS ?? 3);
const SETTLE_MS = Number(process.env.SETTLE_MS ?? 6_000);

const failures: string[] = [];
function check(ok: unknown, what: string) {
  if (ok) console.log(`  ok  ${what}`);
  else {
    console.log(`  FAIL ${what}`);
    failures.push(what);
  }
}

// ---------- 1. 404s, as a crawler or a phone without JavaScript sees them ----------

const stripScripts = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, '');
for (const [path, heading] of [
  ['/questions/xyz', 'That page isn’t here.'],
  ['/join/BADCODE', 'That group link didn’t work.'],
  ['/library/roots/no-such-article', 'That page isn’t here.'],
] as const) {
  // Its own address, so these misses don't spend the join brake of the browser below (5 per address).
  const res = await fetch(BASE + path, { headers: { 'accept-language': 'en', 'x-forwarded-for': '198.51.100.7' }, redirect: 'manual' });
  const html = await res.text();
  const markup = stripScripts(html);
  check(res.status === 404, `${path} answers 404 (got ${res.status})`);
  check(new RegExp(`<h1[^>]*>${heading.replace(/[.?]/g, '\\$&')}</h1>`).test(markup), `${path}: the not-found heading is in the server HTML`);
  check(!html.includes('id="__next_error__"'), `${path}: not the empty error shell`);
  check(/<meta name="robots" content="noindex"/.test(html), `${path}: noindex`);
}
const ok = await fetch(BASE + '/questions/angry-at-god');
check(ok.status === 200, `a real question still answers 200 (got ${ok.status})`);

// ---------- 2. server actions settle ----------

async function phone(ctx: BrowserContext): Promise<Page> {
  const page = await ctx.newPage();
  if (LAT > 0) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: LAT, downloadThroughput: 1_500_000, uploadThroughput: 750_000 });
  }
  return page;
}

/** React has attached to the page's forms and buttons, so a click runs the action, not a plain POST. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => {
    const el = document.querySelector('main form, main button');
    return !!el && Object.keys(el).some((k) => k.startsWith('__reactFiber'));
  });
}

async function open(page: Page, path: string, round: number) {
  await page.goto(BASE + path);
  await hydrated(page);
  // Vary the moment of the tap: right away (prefetches still in flight) and a little later.
  await page.waitForTimeout([0, 60, 400][round % 3]);
}

/** Taps `button`, then waits for `done` and for the button to stop being busy. */
async function settles(what: string, button: Locator, done: Locator) {
  const t0 = Date.now();
  await button.click();
  const shown = await done.first().waitFor({ state: 'visible', timeout: SETTLE_MS }).then(() => true, () => false);
  let idle = false;
  if (shown && (await button.count())) {
    idle = await button
      .evaluate((b, ms) => new Promise<boolean>((resolve) => {
        const free = () => !(b as HTMLButtonElement).disabled && b.getAttribute('aria-disabled') !== 'true';
        if (free()) return resolve(true);
        const t = setInterval(() => free() && (clearInterval(t), resolve(true)), 50);
        setTimeout(() => (clearInterval(t), resolve(false)), ms);
      }), 2_000)
      .catch(() => true); // the button left the page with the old view: also settled
  } else idle = shown;
  check(shown && idle, `${what} settles (${Date.now() - t0} ms)`);
}

async function signIn(page: Page, email: string, name: string, next: string) {
  await page.goto(`${BASE}/signin?next=${encodeURIComponent(next)}`);
  await hydrated(page);
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASSWORD);
  await page.locator('form button[class*=btn]').last().click();
  if (await page.waitForURL((u) => u.pathname === next, { timeout: 10_000 }).then(() => true, () => false)) return;
  await page.goto(`${BASE}/signup?next=${encodeURIComponent(next)}`);
  await hydrated(page);
  await page.fill('input[name=name]', name);
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASSWORD);
  await page.check('input[name=consent]');
  await page.locator('form button[class*=btn]').last().click();
  await page.waitForURL((u) => u.pathname === next, { timeout: 20_000 });
}

const browser = await chromium.launch();
try {
  // Each browser gets its own address (documentation range), so misses the other checks spent on
  // the shared 'local' brake (they open /join/ABC234 at every width) can't block these joins.
  const leaderCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.21' } });
  const leader = await phone(leaderCtx);
  await signIn(leader, LEADER, 'Joan Leader-Surname', '/facilitate/groups');

  const memberCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, extraHTTPHeaders: { 'x-forwarded-for': '198.51.100.22' } });
  const member = await phone(memberCtx);
  await signIn(member, `actions-${Date.now().toString(36)}@example.test`, 'Ada Member', '/account');

  for (let r = 0; r < ROUNDS; r++) {
    console.log(`round ${r + 1} of ${ROUNDS}`);

    // Start a group: /facilitate/groups has a loading.tsx and the action revalidates it.
    await open(leader, '/facilitate/groups', r);
    const group = `Actions ${Date.now().toString(36)}`;
    await leader.fill('input[name=name]', group);
    await settles('Start a group (/facilitate/groups)', leader.getByRole('button', { name: 'Start a group' }), leader.getByRole('heading', { name: group }));
    const section = leader.locator('section', { has: leader.getByRole('heading', { name: group }) });
    const code = (await section.innerHTML().catch(() => '')).match(/\/join\/([A-Z0-9]{6})/)?.[1] ?? '';
    check(code.length === 6, `the new group has a join code (${code})`);

    // Join by code on /account (loading.tsx; revalidates /account).
    await open(member, '/account', r);
    await member.fill('input[name=code]', code);
    await settles('Join by code (/account)', member.getByRole('button', { name: 'Join', exact: true }), member.getByText('You’re in.'));

    // Rename on /account: revalidates the layout, then redirects back to the same page.
    await open(member, '/account', r);
    await member.fill('input[name=name]', `Ada ${r}`);
    await settles('Save name (/account)', member.locator('form', { has: member.locator('input[name=name]') }).getByRole('button'), member.getByText('Name saved.'));

    // Mark done on a question: revalidates /account from a page without a loading boundary.
    await open(member, '/questions/angry-at-god', r);
    const mark = member.locator('main button[aria-pressed]', { hasText: /Mark as done|Done/ }).last();
    const was = await mark.getAttribute('aria-pressed');
    await settles('Mark done (/questions/…)', mark, member.locator(`main button[aria-pressed="${was === 'true' ? 'false' : 'true'}"]`, { hasText: /Mark as done|Done/ }));

    // The private stage question on a session page (saves without revalidating).
    await open(member, '/course/1', r);
    const ask = member.locator('main details', { has: member.locator('input[name=stage]') }).first();
    if (await ask.count()) {
      if (!(await ask.evaluate((d) => (d as HTMLDetailsElement).open))) await ask.locator('summary').click();
      const n = (r % 2) + 1;
      await settles('Stage picker (/course/1)', ask.locator(`fieldset label:nth-of-type(${n})`), ask.locator(`fieldset label:nth-of-type(${n}) input:checked`));
    } else check(r > 0, 'the stage question is on /course/1');
  }

  // Start a notebook study once: /study/notebook has a loading.tsx; the action revalidates /study.
  await open(member, '/study/notebook', 0);
  await member.locator('fieldset label.passage-option').first().click();
  await settles('Start a notebook study (/study/notebook)', member.locator('main form button[type=submit]'), member.locator('.notebook-sheet'));

  // The Talk form, once (it is throttled per address).
  await open(member, '/talk', 0);
  await member.fill('textarea[name=message]', 'A test message from check:actions.');
  const contact = member.locator('input[name=contact]');
  if (!(await contact.inputValue())) await contact.fill('ada@example.test');
  await member.check('main input[name=consent]');
  await settles('Talk form (/talk)', member.locator('main form button[type=submit], main form button.btn').last(), member.getByText('A real person will read this'));
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(`\ncheck:actions: ${failures.length} failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\ncheck:actions: all good');
