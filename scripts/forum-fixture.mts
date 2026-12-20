/** Shared by the browser checks: an admin's account, and a group with a forum in it. Local servers only. */
import type { Page } from 'playwright';

export const FORUM_ADMIN = process.env.A11Y_ADMIN ?? 'a11y-admin@example.test';
const PASSWORD = 'a11y-check-admin-password';

/** Signs the admin in, or up on a fresh database. False when that account isn't an admin on this server. */
export async function signInAdmin(page: Page, base: string, email = FORUM_ADMIN): Promise<boolean> {
  const landed = () => page.waitForURL((u) => u.pathname === '/account', { timeout: 8000 }).then(() => true, () => false);
  await page.goto(`${base}/signup?next=/account`);
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=name]', 'A11y Admin');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASSWORD);
  await page.check('input[name=consent]');
  await page.locator('form button[class*=btn]').last().click();
  if (!(await landed())) {
    await page.goto(`${base}/signin?next=/account`);
    await page.waitForLoadState('networkidle');
    await page.fill('input[name=email]', email);
    await page.fill('input[name=password]', PASSWORD);
    await page.locator('form button[class*=btn]').last().click();
    if (!(await landed())) return false;
  }
  const res = await page.goto(`${base}/facilitate/forum-reports`);
  return !!res?.ok() && new URL(page.url()).pathname === '/facilitate/forum-reports';
}

/** Starts a group (the page is signed in as an admin, in English) and returns its id and code. */
export async function makeGroup(page: Page, base: string, name: string): Promise<{ id: number; code: string }> {
  await page.goto(`${base}/facilitate/groups`);
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=name]', name);
  await page.getByRole('button', { name: 'Start a group' }).click();
  const section = page.locator('section', { has: page.getByRole('heading', { name }) });
  await section.waitFor();
  const href = await section.locator('a[href*="/facilitate/groups/"]').first().getAttribute('href');
  const id = Number(href!.match(/\/groups\/(\d+)/)![1]);
  await page.goto(`${base}/facilitate/groups/${id}`);
  const code = (await page.getByTestId('group-code').innerText()).trim();
  return { id, code };
}

/** Joins with the link, from an address of its own: the sweeps open /join/ABC234 over and over, and use up the shared one's tries. */
export async function joinGroup(page: Page, base: string, code: string) {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `198.51.100.${1 + Math.floor(Math.random() * 250)}` });
  await page.goto(`${base}/join/${code}`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Join this group' }).click();
  await page.getByText('You’re in.').waitFor();
  await page.setExtraHTTPHeaders({});
}

/** Starts a conversation and returns its id. `lesson` picks that option (by position) in the list of sessions. */
export async function startThread(page: Page, base: string, group: number, title: string, body: string, lesson = 0): Promise<number> {
  await page.goto(`${base}/groups/${group}/new`);
  await page.waitForLoadState('networkidle');
  await page.fill('[data-forum-start] input[name=title]', title);
  if (lesson) await page.selectOption('[data-forum-start] select[name=item]', { index: lesson });
  await page.fill('[data-forum-start] textarea[name=body]', body);
  await page.locator('[data-forum-start] button').click();
  await page.waitForURL(new RegExp(`/groups/${group}/\\d+$`));
  return Number(new URL(page.url()).pathname.split('/').pop());
}

export async function replyTo(page: Page, base: string, group: number, thread: number, body: string) {
  await page.goto(`${base}/groups/${group}/${thread}`);
  await page.waitForLoadState('networkidle');
  const n = await page.locator('[data-forum-replies] [data-post]').count();
  await page.fill('[data-forum-reply] textarea[name=body]', body);
  await page.locator('[data-forum-reply] button').click();
  await page.locator('[data-forum-replies] [data-post]').nth(n).waitFor();
}

export async function report(page: Page, base: string, group: number, thread: number, reason: string, note = '') {
  await page.goto(`${base}/groups/${group}/${thread}`);
  await page.waitForLoadState('networkidle');
  await page.locator('[data-tool=report]').first().click();
  await page.locator(`input[name=reason][value=${reason}]`).check();
  if (note) await page.fill('textarea[name=note]', note);
  await page.getByRole('button', { name: 'Send report' }).click();
  await page.getByText('Thank you. An admin will look at it.').waitFor();
}
