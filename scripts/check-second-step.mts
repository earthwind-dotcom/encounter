/**
 * The second sign-in step in a real browser (src/lib/second-step.ts): an admin is asked on the desk, scans the code
 * (read here the way a phone would), saves ten recovery codes that are shown once, and from then on a new sign-in opens
 * no admin page until a code is in. Then a recovery code, and turning it off. Axe (WCAG A/AA) and no sideways scroll on
 * each screen, EN/ES, light/dark, 390/1280. Screenshots go to SHOTS.
 *
 *   SECOND_STEP_KEY=$(openssl rand -base64 32) ADMIN_EMAILS=second-step-admin@example.test PGLITE_DIR=$(mktemp -d) SITE_URL=http://localhost:4149 npx next start -p 4149 &
 *   then   BASE=http://localhost:4149 npm run check:second-step
 *
 * Local servers only: it signs up throwaway accounts.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import jsQR from 'jsqr';
import { chromium, type Page } from 'playwright';
import sharp from 'sharp';
import { codeAt } from '../src/lib/second-step.ts';

const BASE = process.env.BASE ?? 'http://localhost:4149';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:second-step runs against a local server only, not ${BASE}`);
const ADMIN = process.env.STEP_ADMIN ?? 'second-step-admin@example.test';
const PASSWORD = 'second-step-check-password';
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`check:second-step failed: ${what}`);
  console.log(`  ok  ${what}`);
}

/** Both languages, both schemes, both widths. `reload` is false for a screen that is gone once you leave it. */
async function look(page: Page, name: string, reload = true) {
  const url = page.url();
  for (const lang of reload ? (['en', 'es'] as const) : (['en'] as const)) {
    if (reload) await page.context().addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        if (reload) await page.goto(url, { waitUntil: 'networkidle' });
        else await page.waitForTimeout(300);
        const where = `${name} ${lang} ${scheme} ${width}`;
        check((await page.evaluate(() => document.documentElement.scrollWidth)) <= width, `${where}: no sideways scroll`);
        await page.addScriptTag({ path: axePath });
        const bad = await page.evaluate(async () => {
          // @ts-expect-error axe is injected above
          const r = await window.axe.run(document.querySelector('main') ?? document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
          return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
        });
        check(!bad.length, `${where}: no axe violations${bad.length ? `: ${bad.join('; ')}` : ''}`);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/step-${name}-${lang}-${scheme}-${width}.png`, fullPage: true });
      }
    }
  }
  if (reload) await page.context().addCookies([{ name: 'enc_lang', value: 'en', url: BASE }]);
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
  if (reload) await page.goto(url, { waitUntil: 'networkidle' });
}

const browser = await chromium.launch();
try {
  const newPage = async () => (await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage();
  const at = (path: string) => (u: URL) => u.pathname === path;
  const signIn = async (page: Page, next: string) => {
    await page.goto(`${BASE}/signin?next=${encodeURIComponent(next)}`, { waitUntil: 'networkidle' });
    await page.fill('input[name=email]', ADMIN);
    await page.fill('input[name=password]', PASSWORD);
    await page.locator('form button[class*=btn]').last().click();
  };

  // 1. The admin is asked on the desk, not made to.
  const page = await newPage();
  await page.goto(`${BASE}/signup?next=/facilitate`, { waitUntil: 'networkidle' });
  await page.fill('input[name=name]', 'Ines Sample');
  await page.fill('input[name=email]', ADMIN);
  await page.fill('input[name=password]', PASSWORD);
  await page.check('input[name=consent]');
  await page.locator('form button[class*=btn]').last().click();
  await page.waitForURL(at('/facilitate'));
  await page.waitForLoadState('networkidle');
  await look(page, 'desk');
  await page.locator('[data-second-step-ask] a').click();
  await page.waitForURL(at('/account/second-step'));
  await page.waitForLoadState('networkidle');
  await look(page, 'start');

  // 2. Scan, and type the first code.
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('[data-step-setup]').waitFor();
  const shown = (await page.locator('[data-step-secret]').innerText()).replace(/\s/g, '');
  const { data, info } = await sharp(await page.locator('svg.qr-code').screenshot()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const read = new URL(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? 'x:');
  check(read.protocol === 'otpauth:' && read.searchParams.get('secret') === shown && read.searchParams.get('issuer') === 'Encounter', 'the QR code reads as the key beside it');
  await look(page, 'scan');
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const secret = Buffer.from(shown.split('').map((c) => ABC.indexOf(c).toString(2).padStart(5, '0')).join('').match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  let last = 0;
  /** The next code an authenticator app would show: never the same one twice, so this can wait up to half a minute. */
  const code = async () => {
    while (Math.floor(Date.now() / 30_000) + 1 <= last) await page.waitForTimeout(500);
    last = Math.max(last + 1, Math.floor(Date.now() / 30_000));
    return codeAt(secret, last);
  };
  await page.fill('[data-step-setup] input[name=code]', await code());
  await page.getByRole('button', { name: 'Turn it on' }).click();
  await page.locator('[data-recovery-codes]').waitFor();
  const codes = await page.locator('[data-recovery-codes] li').allInnerTexts();
  check(codes.length === 10 && new Set(codes).size === 10, 'ten recovery codes, still on screen after the page redraws');
  await look(page, 'codes', false);
  await page.getByRole('button', { name: 'I’ve saved them' }).click();
  await page.locator('[data-second-step=on]').waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  check(!codes.some((c) => c === 'x') && !(await page.content()).includes(codes[0]), 'they are never shown again');
  check((await page.locator('[data-codes-left]').getAttribute('data-codes-left')) === '10', 'the page says it’s on, with ten codes left');
  await look(page, 'on');
  await page.getByText('Turn it off', { exact: true }).click();
  await look(page, 'off-warning', false);
  check((await page.goto(`${BASE}/facilitate`))?.ok() && at('/facilitate')(new URL(page.url())), 'this browser is an admin’s still');
  check((await page.locator('[data-second-step-ask]').count()) === 0, 'and the desk stops asking');

  // 3. Another browser with the right password: nothing an admin has, until the code.
  const second = await newPage();
  await signIn(second, '/facilitate/activity');
  await second.waitForURL(at('/second-step'));
  await second.waitForLoadState('networkidle');
  for (const path of ['/facilitate', '/facilitate/learners', '/facilitate/activity', '/facilitate/groups', '/account/second-step']) {
    await second.goto(BASE + path);
    // (The groups page has a loading screen, so its redirect arrives a moment after the page does.)
    check(await second.waitForURL(at('/second-step'), { timeout: 8000 }).then(() => true, () => false), `${path} asks for the code first`);
  }
  check((await second.goto(`${BASE}/api/debug/ip`))?.status() === 404, 'an admin address is a 404');
  await second.goto(`${BASE}/second-step?next=/facilitate/activity`, { waitUntil: 'networkidle' });
  await look(second, 'enter');
  await second.fill('input[name=code]', '000000');
  await second.getByRole('button', { name: 'Continue' }).click();
  await second.getByRole('alert').filter({ hasText: 'didn’t work' }).waitFor();
  await second.fill('input[name=code]', await code());
  await second.getByRole('button', { name: 'Continue' }).click();
  await second.waitForURL(at('/facilitate/activity'));
  // Written after the answer, which already carried this page: look again.
  await second.waitForTimeout(500);
  await second.reload({ waitUntil: 'networkidle' });
  await second.locator('[data-event=second_step_passed]').first().waitFor();
  check((await second.locator('[data-event=second_step_on]').count()) === 1 && (await second.locator('[data-event=second_step_refused]').count()) === 1, 'a right code opens the page they asked for, and the record has all of it');
  await second.context().close();

  // 4. Without the phone.
  const third = await newPage();
  await signIn(third, '/facilitate');
  await third.waitForURL(at('/second-step'));
  await third.waitForLoadState('networkidle');
  await third.getByText('I don’t have my phone').click();
  await look(third, 'recovery', false);
  await third.fill('input[name=recovery] ~ label input[name=code]', codes[0].toLowerCase());
  await third.getByRole('button', { name: 'Use this code' }).click();
  await third.waitForURL(at('/account/second-step'));
  check((await third.locator('[data-codes-left]').getAttribute('data-codes-left')) === '9', 'a recovery code gets them in, and nine are left');
  await third.getByText('Turn it off', { exact: true }).click();
  await third.getByRole('button', { name: 'Yes, turn it off' }).click();
  await third.locator('[data-second-step=off]').waitFor();
  check(true, 'it can be turned off');
  await third.context().close();

  // 5. Deleting an account may stop to ask first, so unsaved words leave the device only once it has happened.
  const fourth = await newPage();
  await fourth.goto(`${BASE}/signup?next=/account`, { waitUntil: 'networkidle' });
  await fourth.fill('input[name=name]', 'Omar Sample');
  await fourth.fill('input[name=email]', `omar-${Date.now().toString(36)}@example.test`);
  await fourth.fill('input[name=password]', PASSWORD);
  await fourth.check('input[name=consent]');
  await fourth.locator('form button[class*=btn]').last().click();
  await fourth.waitForURL(at('/account'));
  const draft = () => fourth.evaluate(() => localStorage.getItem('enc-draft:0:note:test'));
  await fourth.waitForLoadState('networkidle');
  await fourth.evaluate(() => localStorage.setItem('enc-draft:0:note:test', JSON.stringify({ body: 'private', at: 1 })));
  const remove = async (word: string) => {
    if (!(await fourth.locator('#delete input[name=confirm]').isVisible())) await fourth.locator('#delete summary').click();
    await fourth.fill('#delete input[name=confirm]', word);
    await fourth.locator('#delete form button').click();
  };
  await remove('not yet');
  await fourth.waitForURL((u) => u.searchParams.get('delete') === 'confirm');
  check(await draft(), 'a delete that was sent back keeps what wasn’t saved yet');
  await remove('DELETE');
  await fourth.waitForURL((u) => u.searchParams.has('deleted'));
  await fourth.waitForTimeout(500);
  check(!(await draft()), 'and one that happened takes it off the device');
  await fourth.evaluate(() => localStorage.setItem('enc-draft:0:note:test', '{"body":"x","at":1}'));
  await fourth.goto(`${BASE}/?deleted=1`, { waitUntil: 'networkidle' });
  check(await draft(), 'a link to that page removes nothing by itself');
  await fourth.context().close();
  console.log('check:second-step passed');
} finally {
  await browser.close();
}
