/**
 * The activity record in a real browser (src/lib/activity.ts). What only a running server can show: work left for
 * after the answer is done, a link that is only on screen or under the mouse doesn't count as opening a person's page,
 * and the page itself has no sideways scroll and no axe violation in EN/ES, light/dark, at 390 and 1280.
 * Screenshots go to SHOTS.
 *
 *   ADMIN_EMAILS=a11y-admin@example.test PGLITE_DIR=$(mktemp -d) SITE_URL=http://localhost:4148 npx next start -p 4148 &
 *   then   BASE=http://localhost:4148 npm run check:activity
 *
 * Local servers only: it signs up throwaway accounts.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';
import { signInAdmin } from './forum-fixture.mts';

const BASE = process.env.BASE ?? 'http://localhost:4148';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:activity runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const stamp = Date.now().toString(36);
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const PASSWORD = 'activity-check-password';

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`check:activity failed: ${what}`);
  console.log(`  ok  ${what}`);
}

const browser = await chromium.launch();
try {
  const newPage = async () => (await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage();
  const email = `mira-${stamp}@example.test`;
  const signIn = async (page: Page, password: string) => {
    await page.goto(`${BASE}/signin?next=/account`, { waitUntil: 'networkidle' });
    await page.fill('input[name=email]', email);
    await page.fill('input[name=password]', password);
    await page.locator('form button[class*=btn]').last().click();
  };

  // A learner: an account, a refused sign-in, then a good one.
  const learner = await newPage();
  await learner.goto(`${BASE}/signup?next=/account`, { waitUntil: 'networkidle' });
  await learner.fill('input[name=name]', `Mira ${stamp}`);
  await learner.fill('input[name=email]', email);
  await learner.fill('input[name=password]', PASSWORD);
  await learner.check('input[name=consent]');
  await learner.locator('form button[class*=btn]').last().click();
  await learner.waitForURL((u) => u.pathname === '/account');
  await learner.context().clearCookies();
  await signIn(learner, 'not the password at all');
  await learner.getByText('do not match').waitFor();
  await signIn(learner, PASSWORD);
  await learner.waitForURL((u) => u.pathname === '/account');
  check((await learner.goto(`${BASE}/facilitate/activity`))?.status() === 404, 'the record is a 404 for a learner');
  await learner.context().close();

  // The admin looks at the lists without opening anyone.
  const page = await newPage();
  check(await signInAdmin(page, BASE), 'an admin signs in');
  const events = async (q = '') => {
    await page.goto(`${BASE}/facilitate/activity${q}`, { waitUntil: 'networkidle' });
    return page.locator('[data-activity] [data-event]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-event')!, e.textContent ?? ''] as const));
  };
  const about = async (event: string) => (await events()).filter(([e, text]) => e === event && text.includes(`Mira ${stamp}`)).length;
  for (const path of ['/facilitate', '/facilitate/learners']) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    const link = page.locator(path === '/facilitate' ? '[data-person-progress]' : 'a[href*="/facilitate/learners/"]').filter({ hasText: `Mira ${stamp}` }).locator('visible=true').first();
    await link.scrollIntoViewIfNeeded();
    await link.hover();
    await page.waitForTimeout(1200);
  }
  check((await about('learner_opened')) === 0, 'seeing a person in a list, or pointing at them, isn’t opening their page');
  await page.goto(`${BASE}/facilitate/learners`, { waitUntil: 'networkidle' });
  await page.locator('a[href*="/facilitate/learners/"]').filter({ hasText: `Mira ${stamp}` }).locator('visible=true').first().click();
  await page.waitForURL((u) => /\/learners\/\d+$/.test(u.pathname));
  await page.waitForLoadState('networkidle');
  check((await about('learner_opened')) === 1, 'opening it is, once');
  check((await about('sign_in_password')) === 2 && (await about('sign_in_refused')) === 1, 'the learner’s sign-ins and the refusal were written after the answer');
  const all = await events();
  check(all.some(([e]) => e === 'activity_opened') && all.some(([e]) => e === 'talk_opened'), 'so are opening the Talk messages and this record');
  check(!all.some(([, text]) => text.includes('@')), 'no email address is on the page');
  check((await events('?show=refused')).every(([e]) => e === 'sign_in_refused'), 'the filter narrows it');

  for (const lang of ['en', 'es'] as const) {
    await page.context().addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await page.goto(`${BASE}/facilitate/activity`, { waitUntil: 'networkidle' });
        const where = `${lang} ${scheme} ${width}`;
        check((await page.evaluate(() => document.documentElement.scrollWidth)) <= width, `${where}: no sideways scroll`);
        await page.addScriptTag({ path: axePath });
        const bad = await page.evaluate(async () => {
          // @ts-expect-error axe is injected above
          const r = await window.axe.run(document.querySelector('main') ?? document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
          return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
        });
        check(!bad.length, `${where}: no axe violations${bad.length ? `: ${bad.join('; ')}` : ''}`);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/activity-${lang}-${scheme}-${width}.png`, fullPage: true });
      }
    }
  }
  console.log('check:activity passed');
} finally {
  await browser.close();
}
