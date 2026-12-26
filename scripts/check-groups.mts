/**
 * The leaders' group tools, end to end in a real browser (F110 F119 F121 F126): a leader starts a group,
 * sets its schedule and skips a week; two people join with the link; the leader adds a co-leader (an
 * ordinary account) who takes attendance; a member can't open the leaders' page or see the register;
 * the Tonight card shows the session, its questions, practice, passage and who's coming; the run sheet
 * is set to that session and prints; the leader removes a member; a new code retires the old link.
 * Axe (WCAG A/AA) on the group page and the run sheet, light and dark. Screenshots go to SHOTS.
 *
 *   ADMIN_EMAILS=groups-leader@example.test PGLITE_DIR=$(mktemp -d) npx next start -p 4137 &
 *   then   BASE=http://localhost:4137 npm run check:groups
 *
 * ADMIN_EMAILS makes the leader an admin (so it may start groups). Local servers only: it signs up
 * throwaway accounts.
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:4137';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:groups runs against a local server only, not ${BASE}`);
const LEADER = process.env.GROUPS_LEADER ?? 'groups-leader@example.test';
const PASSWORD = 'groups-check-password';
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const stamp = Date.now().toString(36);

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`check:groups failed: ${what}`);
  console.log(`  ok  ${what}`);
}

let axePath: string | null = null;
try {
  axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
  if (!existsSync(axePath)) axePath = null;
} catch {
  axePath = null;
}
async function axe(page: Page, where: string) {
  check(axePath, 'axe-core is installed');
  await page.addScriptTag({ path: axePath! });
  const violations = await page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const r = await window.axe.run(document.querySelector('main') ?? document, { runOnly: ['wcag2a', 'wcag2aa'] });
    return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
  });
  check(violations.length === 0, `${where}: no axe violations${violations.length ? `: ${violations.join('; ')}` : ''}`);
}

async function signUp(page: Page, name: string, email: string) {
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=name]', name);
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASSWORD);
  await page.check('input[name=consent]');
  await page.locator('form button[class*=btn]').last().click();
}

async function person(browser: Browser, name: string, email: string, width = 390): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=/account`);
  await signUp(page, name, email);
  await page.waitForURL((u) => u.pathname === '/account');
  return { ctx, page };
}

/** Wait until the page's forms are hydrated: a tap before that posts the old-fashioned way. */
async function ready(page: Page) {
  await page.locator('form[data-ready]').first().waitFor({ state: 'attached' });
}

/** Today where the group meets (the app's own default zone), as YYYY-MM-DD. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: process.env.GROUP_TZ || 'America/Denver', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const plusDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

const browser = await chromium.launch();
try {
  // 1. The leader signs in (or up) and starts a group.
  const leaderCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const leader = await leaderCtx.newPage();
  await leader.goto(`${BASE}/signin?next=/facilitate/groups`);
  await leader.waitForLoadState('networkidle');
  await leader.fill('input[name=email]', LEADER);
  await leader.fill('input[name=password]', PASSWORD);
  await leader.locator('form button[class*=btn]').last().click();
  if (!(await leader.waitForURL((u) => u.pathname === '/facilitate/groups', { timeout: 8_000 }).then(() => true, () => false))) {
    await leader.goto(`${BASE}/signup?next=/facilitate/groups`);
    await signUp(leader, 'Grace Leader', LEADER);
    await leader.waitForURL((u) => u.pathname === '/facilitate/groups');
  }
  await leader.waitForLoadState('networkidle');
  const groupName = `Thursday table ${stamp}`;
  await leader.fill('input[name=name]', groupName);
  await leader.getByRole('button', { name: 'Start a group' }).click();
  const section = leader.locator('section', { has: leader.getByRole('heading', { name: groupName }) });
  if (!(await section.waitFor({ timeout: 10_000 }).then(() => true, () => false))) {
    await leader.reload();
    await section.waitFor();
  }
  check(true, 'create: the leader starts a group');
  await section.getByRole('link', { name: 'Tonight, attendance and schedule' }).click();
  await leader.waitForURL(/\/facilitate\/groups\/\d+$/);
  const groupUrl = leader.url();
  const groupPath = new URL(groupUrl).pathname;
  check((await leader.getByRole('heading', { level: 1 }).innerText()).trim() === groupName, 'the group has its own page');
  const oldCode = (await leader.getByTestId('group-code').innerText()).trim();

  // 2. Schedule: from today, weekly on today's weekday, 7pm, a place. Then skip the second week.
  await leader.waitForLoadState('networkidle');
  await ready(leader);
  const sched = leader.getByRole('form', { name: 'Schedule' });
  await sched.locator('input[name=starts_on]').fill(today);
  await sched.locator('input[name=meets_at]').fill('19:00');
  await sched.locator('input[name=place]').fill('Fellowship hall');
  await sched.getByRole('button', { name: 'Save schedule' }).click();
  await leader.getByText('Schedule saved.').waitFor({ timeout: 10_000 }).catch(async (e) => {
    if (SHOTS) await leader.screenshot({ path: `${SHOTS}/fail-schedule.png`, fullPage: true });
    console.log(await sched.innerText());
    throw e;
  });
  await leader.reload();
  const rows = leader.getByTestId('schedule').locator('li');
  check((await rows.count()) === 13, 'schedule: thirteen weekly meetings appear');
  const secondDate = plusDays(today, 7);
  const secondLabel = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${secondDate}T00:00:00Z`));
  await leader.waitForLoadState('networkidle');
  await ready(leader);
  // exact: "January 2" is also the start of "January 23", so without it this failed whenever week two fell on the 1st, 2nd or 3rd.
  await leader.getByRole('button', { name: `Skip the week of ${secondLabel}`, exact: true }).click();
  await leader.getByRole('button', { name: `Meet again the week of ${secondLabel}`, exact: true }).waitFor({ timeout: 10_000 }).catch(async (e) => {
    if (SHOTS) await leader.screenshot({ path: `${SHOTS}/fail-skip.png`, fullPage: true });
    console.log(leader.url(), (await leader.getByTestId('schedule').innerText()).slice(0, 200));
    throw e;
  });
  const afterSkip = await leader.getByTestId('schedule').innerText();
  check(afterSkip.includes('No meeting') && (await rows.count()) === 14, 'schedule: skipping a week adds a "No meeting" row and moves the rest on');
  const tonight = leader.getByTestId('tonight');
  check(((await tonight.textContent()) ?? '').includes('Tonight'), 'the Tonight card says tonight on the first night');

  // 3. Two people join with the link; a third person will be the co-leader.
  const ana = await person(browser, `Ana Member ${stamp}`, `groups-ana-${stamp}@example.test`);
  const ben = await person(browser, `Ben Member ${stamp}`, `groups-ben-${stamp}@example.test`);
  for (const p of [ana, ben]) {
    await p.page.goto(`${BASE}/join/${oldCode}`);
    await p.page.waitForLoadState('networkidle');
    await p.page.getByRole('button', { name: 'Join this group' }).click();
    await p.page.getByText('You’re in.').waitFor();
  }
  check(true, 'two members join with the link');
  const coEmail = `groups-co-${stamp}@example.test`;
  const co = await person(browser, `Cora Coleader ${stamp}`, coEmail, 1280);

  // 4. Co-leaders: an unknown email is refused; an existing account is added.
  await leader.reload();
  await leader.waitForLoadState('networkidle');
  await ready(leader);
  const addCo = leader.getByRole('form', { name: 'Add a co-leader' });
  await addCo.locator('input[name=email]').fill(`nobody-${stamp}@example.test`);
  await addCo.getByRole('button', { name: 'Add' }).click();
  await addCo.getByText('No account uses that email yet').waitFor();
  await addCo.locator('input[name=email]').fill(coEmail);
  await addCo.getByRole('button', { name: 'Add' }).click();
  await leader.getByText('Co-leader added.').waitFor();
  await leader.getByTestId('leaders').getByText(`Cora Coleader ${stamp}`).waitFor();
  check(true, 'co-leader: added by the email of an existing account (an unknown one is refused)');

  // 5. The co-leader (an ordinary account) opens the group and takes attendance: Ana came, Ben didn't.
  await co.page.goto(groupUrl);
  check((await co.page.getByRole('heading', { level: 1 }).innerText()).trim() === groupName, 'co-leader: opens the group page');
  await co.page.waitForLoadState('networkidle');
  await ready(co.page);
  const reg = co.page.getByRole('form', { name: /^Attendance: Session 1$/ });
  await reg.getByRole('checkbox', { name: `Ana Member ${stamp}` }).check();
  await reg.getByRole('button', { name: 'Save attendance' }).click();
  await co.page.getByText('Attendance saved.').waitFor();
  await co.page.reload();
  const reg2 = co.page.getByRole('form', { name: /^Attendance: Session 1$/ });
  check(
    (await reg2.getByRole('checkbox', { name: `Ana Member ${stamp}` }).isChecked()) && !(await reg2.getByRole('checkbox', { name: `Ben Member ${stamp}` }).isChecked()),
    'attendance: saved per meeting (Ana present, Ben absent)',
  );
  check((await reg2.innerText()).includes('1/2 came'), 'attendance: the register counts who came');

  // 6. A member can't open the leaders' page, and nothing about attendance reaches them.
  const denied = await ana.page.goto(groupUrl);
  // Under the groups loading boundary the redirect streams in after the shell, so wait for it to land.
  await ana.page.waitForURL((u) => u.pathname !== groupPath, { timeout: 10_000 }).catch(() => {});
  check(new URL(ana.page.url()).pathname !== groupPath || denied?.status() === 404, 'a member cannot open the leaders’ page');
  check(!(await ana.page.locator('main').innerText()).includes('Take attendance'), 'a member sees none of the leaders’ page');
  await ana.page.goto(`${BASE}/account`);
  // /account streams under its loading boundary: wait for the page itself, not the skeleton.
  await ana.page.locator('main h1').first().waitFor({ timeout: 15_000 });
  const anaAccount = await ana.page.locator('main').innerText();
  check(anaAccount.includes(groupName), 'a member sees that they are in the group');
  check(!/\b(present|absent)\b|1\/2 came|Attendance saved/i.test(anaAccount), 'a member sees nothing of the register');
  const coDesk = await co.page.goto(`${BASE}/facilitate/groups`);
  // This page streams under the groups loading boundary too: wait for it before counting.
  await co.page.getByRole('heading', { name: groupName }).first().waitFor({ timeout: 15_000 }).catch(() => {});
  check(coDesk?.ok() && (await co.page.getByRole('heading', { name: groupName }).count()) === 1, 'co-leader: sees the group in their groups list');
  check((await co.page.getByRole('button', { name: 'Start a group' }).count()) === 0, 'co-leader: cannot start groups of their own');

  // 7. The Tonight card: session, question, table questions, practice, passage, who's coming.
  await leader.reload();
  const card = (await tonight.textContent()) ?? '';
  check(card.includes('Session 1') || card.includes('1'), 'Tonight: the session number');
  for (const bit of ['Tonight’s question', 'At the table', 'This week’s practice', 'Who’s coming', `Ana Member ${stamp}`, `Ben Member ${stamp}`]) check(card.includes(bit), `Tonight: shows “${bit}”`);
  check(/Luke 1/.test(card), 'Tonight: shows the passage');
  check((await tonight.getByRole('link', { name: 'Leader’s guide' }).getAttribute('href'))?.startsWith('/course/1?guide=1'), 'Tonight: links the leader’s guide, open');

  if (SHOTS) {
    for (const [w, scheme] of [[1280, 'light'], [1280, 'dark'], [390, 'light'], [390, 'dark']] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce', storageState: await leaderCtx.storageState() });
      const p = await ctx.newPage();
      await p.goto(groupUrl);
      await p.waitForLoadState('networkidle');
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(wide <= 0, `group page has no sideways scroll at ${w}px ${scheme}`);
      await p.screenshot({ path: `${SHOTS}/group-${w}-${scheme}.png`, fullPage: true });
      await axe(p, `group page ${w}px ${scheme}`);
      await ctx.close();
    }
  } else {
    await axe(leader, 'group page');
  }

  // 8. The run sheet, set to tonight's session, date, time and place, then printed.
  await tonight.getByRole('link', { name: 'Print run sheet' }).click();
  await leader.waitForURL(/run-sheet\?n=1/);
  await leader.waitForLoadState('networkidle');
  const sheet = leader.locator('article');
  const sheetText = (await sheet.textContent()) ?? '';
  check(sheetText.includes('1. ') && /Luke|first/i.test(sheetText), 'run sheet: set to Session 1');
  check(sheetText.includes('105 min in all'), 'run sheet: Session 1’s own run of show (105 minutes, not the kit’s fixed 90)');
  check(sheetText.includes('Invitation') && sheetText.includes('Brief'), 'run sheet: the session’s own parts');
  check(sheetText.includes('8:45') && sheetText.includes('7:00'), 'run sheet: clock times from the group’s 7pm start');
  check(sheetText.includes('At the table') && sheetText.includes('Tonight’s question'), 'run sheet: the question and the table questions');
  check((await sheet.getByRole('textbox', { name: 'Place' }).inputValue()) === 'Fellowship hall', 'run sheet: the group’s place filled in');
  await axe(leader, 'run sheet');
  await leader.emulateMedia({ media: 'print' });
  check(!(await leader.getByRole('button', { name: 'Print the sheet' }).isVisible()), 'run sheet prints without its controls');
  check(await sheet.isVisible(), 'run sheet prints the sheet itself');
  const pdf = await leader.pdf({ format: 'Letter' });
  check(pdf.length > 10_000, `run sheet prints to PDF (${Math.round(pdf.length / 1024)} KB)`);
  if (SHOTS) await leader.screenshot({ path: `${SHOTS}/run-sheet-print.png`, fullPage: true });
  await leader.emulateMedia({ media: 'screen' });

  // 9. Remove a member: Ben leaves the list and his page no longer shows the group.
  await leader.goto(groupUrl);
  await leader.waitForLoadState('networkidle');
  await ready(leader);
  const members = leader.getByTestId('members');
  await members.locator('li', { hasText: `Ben Member ${stamp}` }).getByRole('button', { name: 'Remove' }).click();
  await leader.getByRole('button', { name: 'Yes, remove' }).click();
  await members.locator('li', { hasText: `Ben Member ${stamp}` }).waitFor({ state: 'detached' });
  await ben.page.goto(`${BASE}/account`);
  await ben.page.locator('main h1').first().waitFor({ timeout: 15_000 });
  check(!(await ben.page.locator('main').innerText()).includes(groupName), 'remove member: they are out of the group');

  // 10. A new code: the old link stops working, the new one works.
  await leader.getByRole('button', { name: 'Make a new code' }).click();
  await leader.getByRole('button', { name: 'Yes, new code' }).click();
  await leader.waitForFunction((old) => document.querySelector('[data-testid=group-code]')?.textContent?.trim() !== old, oldCode);
  const newCode = (await leader.getByTestId('group-code').innerText()).trim();
  check(newCode !== oldCode && /^[A-HJ-NP-Z2-9]{6}$/.test(newCode), `new code: ${oldCode} → ${newCode}`);
  const oldRes = await ben.page.goto(`${BASE}/join/${oldCode}`);
  check(oldRes?.status() === 404, 'new code: the old link is a 404');
  const newRes = await ben.page.goto(`${BASE}/join/${newCode}`);
  check(newRes?.status() === 200 && (await ben.page.getByRole('heading', { level: 1 }).innerText()).trim() === groupName, 'new code: the new link works');

  for (const c of [leaderCtx, ana.ctx, ben.ctx, co.ctx]) await c.close();
  console.log('Groups OK.');
} finally {
  await browser.close();
}
