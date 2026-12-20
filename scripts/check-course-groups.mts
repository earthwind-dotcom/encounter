/**
 * The six courses are read with a group (src/lib/study-tracks.ts trackOpen), end to end in a real browser:
 * a new member meets the lock and can't mark a locked lesson done; a leader starts a group for one course
 * and opens it to join; a member who has finished On Its Own Terms joins from the course's page and the
 * lessons open, that course only; a code from a leader opens it too. Axe on the lock, light and dark.
 *
 *   ADMIN_EMAILS=course-groups-leader@example.test PGLITE_DIR=$(mktemp -d) npx next start -p 4157 &
 *   then   BASE=http://localhost:4157 npm run check:course-groups
 *
 * Local servers only: it signs up throwaway accounts. Screenshots go to SHOTS.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:4157';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:course-groups runs against a local server only, not ${BASE}`);
const LEADER = process.env.COURSE_GROUPS_LEADER ?? 'course-groups-leader@example.test';
const PASSWORD = 'groups-check-password';
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const stamp = Date.now().toString(36);
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const LOCK = '[data-course-lock]';

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`check:course-groups failed: ${what}`);
  console.log(`  ok  ${what}`);
}
async function look(page: Page, name: string) {
  await page.addScriptTag({ path: axePath });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
    await page.evaluate((d) => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
    const bad = await page.evaluate(async () => {
      // @ts-expect-error axe is injected above
      const r = await window.axe.run(document.querySelector('main') ?? document, { runOnly: ['wcag2a', 'wcag2aa'] });
      return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes[0].target.join(' ')})`);
    });
    check(!bad.length, `${name}${dark ? ' dark' : ''}: no axe violations ${bad.join('; ')}`);
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      // A moment for fonts and the header's own resize handling: the page can widen just after a resize.
      await page.evaluate(() => new Promise((r) => setTimeout(r, 150)));
      const wide = await page.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth ? null : [...document.querySelectorAll('body *:not(i)')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).slice(0, 4).map((e) => `${e.tagName}.${String(e.className).slice(0, 60)}`).join(' | ') || 'unknown');
      check(wide === null, `${name}${dark ? ' dark' : ''}: no sideways scroll at ${width}${wide === null ? '' : ` (${wide})`}`);
      if (SHOTS && width !== 320) await page.screenshot({ path: `${SHOTS}/${name}-${width}${dark ? '-dark' : ''}.png`, fullPage: true });
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
}

const browser = await chromium.launch();
async function person(name: string, email: string) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=/account`);
  await page.waitForLoadState('networkidle');
  for (const [k, v] of [['name', name], ['email', email], ['password', PASSWORD]]) await page.fill(`input[name=${k}]`, v);
  await page.check('input[name=consent]');
  await page.locator('form button[class*=btn]').last().click();
  await page.waitForURL((u) => u.pathname === '/account');
  return page;
}
/** Marks a lesson done the way a reader does: the button at its end. */
async function finish(page: Page, n: number) {
  await page.goto(`${BASE}/study/${n}`, { waitUntil: 'networkidle' });
  await page.locator('[data-complete-button]').click();
  // Marking done moves on by itself, after the action has saved.
  await page.waitForURL((u) => u.pathname !== `/study/${n}`);
}

try {
  // Signed out, a lesson of one of the six never promises that an account alone opens it.
  const visitor = await (await browser.newContext()).newPage();
  for (const [at, says, never] of [['/study/36', 'read with a group', 'opens every other lesson'], ['/es/study/36', 'se lee con un grupo', 'abre todas las demás'], ['/signup?next=%2Fstudy%2F36', 'Come on in', 'free with an account']]) {
    await visitor.goto(`${BASE}${at}`, { waitUntil: 'networkidle' });
    const text = await visitor.locator('main').innerText();
    check(text.includes(says) && !text.includes(never), `${at}: a visitor is told how the lesson opens`);
  }
  await visitor.goto(`${BASE}/study/36`, { waitUntil: 'networkidle' });
  check((await visitor.locator('main a[href*="/signin"][href*="study%2F36"]').count()) > 0, 'signing in from a lesson comes back to that lesson');
  await visitor.context().close();

  const [leader, ana] = await Promise.all([person('Lee Ortiz', LEADER), person('Ana Reed', `ana-${stamp}@example.test`)]);

  await ana.goto(`${BASE}/study/law`, { waitUntil: 'networkidle' });
  check((await ana.locator(LOCK).count()) === 1, 'a new member sees the lock on Rescue Before Rules');
  check((await ana.locator(`${LOCK} a[href="/study/1"]`).count()) === 1, 'the lock points to lesson 1 of On Its Own Terms');
  check((await ana.locator(`${LOCK} a[href^="/talk"]`).count()) === 1, 'with no open group, it offers to ask about one');
  await look(ana, 'lock-new');
  await ana.setViewportSize({ width: 1280, height: 900 });
  await ana.goto(`${BASE}/study/15`, { waitUntil: 'networkidle' });
  check((await ana.locator(LOCK).count()) === 1 && (await ana.locator('#notebook').count()) === 0, 'a locked lesson shows the lock, not the lesson or its notebook');

  await leader.goto(`${BASE}/facilitate/groups`, { waitUntil: 'networkidle' });
  check((await leader.locator('input[name=course]').count()) === 8, 'a leader can pick any of the eight courses');
  const name = `Thursday law ${stamp}`;
  await leader.fill('input[name=name]', name);
  await leader.fill('input[name=starts_on]', '2027-01-07');
  await leader.locator('label:has(input[value="study-law"])').click();
  await leader.locator('form:has(input[value="study-law"]) button').click();
  const card = leader.locator('section.paper', { hasText: name });
  await card.waitFor();
  await look(leader, 'groups');
  await leader.setViewportSize({ width: 1280, height: 900 });
  await card.locator('[data-group-link]').click();
  await leader.waitForURL(/\/facilitate\/groups\/\d+$/);
  await leader.locator('form[data-ready]').first().waitFor({ state: 'attached' });
  const code = (await leader.getByTestId('group-code').textContent())!.trim();
  check((await leader.getByTestId('schedule').locator('li').count()) === 4, 'the group meets once for each of the four lessons, not all 36');
  await leader.getByTestId('open-to-join').locator('button').click();
  await leader.getByTestId('open-to-join').getByText('Open to join').waitFor();
  await look(leader, 'group');

  await ana.goto(`${BASE}/study/law`, { waitUntil: 'networkidle' });
  check((await ana.locator(`${LOCK} [data-open-groups] li`).filter({ hasText: name }).count()) === 1, 'the open group is listed on its course page');
  check((await ana.locator(`${LOCK} [data-open-groups] button`).count()) === 0, 'it can’t be joined before On Its Own Terms is finished');
  check(!(await ana.locator(LOCK).innerHTML()).includes(code), 'the listing doesn’t give away the group code');
  for (let n = 1; n <= 14; n++) await finish(ana, n);
  await ana.goto(`${BASE}/study/law`, { waitUntil: 'networkidle' });
  check((await ana.locator(`${LOCK} [data-open-groups] button`).count()) >= 1, 'once it is finished, the group can be joined');
  await look(ana, 'lock-ready');
  await ana.setViewportSize({ width: 1280, height: 900 });
  await ana.locator(`${LOCK} li`, { hasText: name }).locator('button').last().click();
  await ana.locator(LOCK).waitFor({ state: 'detached' });
  check(new URL(ana.url()).pathname === '/study/law', 'joining comes back to the course, now open');
  await ana.goto(`${BASE}/study/15`, { waitUntil: 'networkidle' });
  check((await ana.locator(LOCK).count()) === 0 && (await ana.locator('#notebook').count()) === 1, 'its lessons and their notebook are open');
  await ana.goto(`${BASE}/study/story`, { waitUntil: 'networkidle' });
  check((await ana.locator(LOCK).count()) === 1, 'the other five still wait for a group of their own');
  await ana.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  check((await ana.locator('a[href="/study/law"]', { hasText: 'Rescue Before Rules' }).count()) >= 1, 'her home links her group’s course');

  const ben = await person('Ben Cole', `ben-${stamp}@example.test`);
  await ben.goto(`${BASE}/join/${code}`, { waitUntil: 'networkidle' });
  check((await ben.locator('main').textContent())!.includes('Rescue Before Rules'), 'the join link names the course');
  await look(ben, 'join');
  await ben.locator('form:has(input[name=code]) button').first().click();
  await ben.waitForURL(/joined=1/);
  await ben.locator('a[href="/study/15"]').first().click();
  await ben.waitForURL(/\/study\/15$/);
  check((await ben.locator(LOCK).count()) === 0, 'a code from a leader opens the course right away');
} finally {
  await browser.close();
}
console.log('check:course-groups OK');
