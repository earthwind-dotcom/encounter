/**
 * Join-link check, end to end in a real browser (F123, F230): a facilitator starts a group and
 * gets a join link with a QR code; a stranger opens /join/CODE, makes a new account, comes straight
 * back to the link, taps Join and lands in the group; the facilitator then sees them. Also checks
 * that the QR codes on the groups page and the table card decode (with jsQR) to the join link,
 * and that an unknown code gets a real 404.
 *
 *   SITE_URL=http://localhost:3418 ADMIN_EMAILS=join-leader@example.test PGLITE_DIR=$(mktemp -d) \
 *     npx next start -p 3418 &      then      BASE=http://localhost:3418 npm run check:join
 *
 * ADMIN_EMAILS makes the leader account an admin (so it may start groups) and SITE_URL makes the
 * QR codes point at this server. Local servers only: it signs up throwaway accounts.
 */
import { chromium, type Locator, type Page } from 'playwright';
import jsQRModule from 'jsqr';

const BASE = process.env.BASE ?? 'http://localhost:3418';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:join runs against a local server only, not ${BASE}`);
const LEADER = process.env.JOIN_LEADER ?? 'join-leader@example.test';
const PASSWORD = 'join-check-password';
type JsQR = (d: Uint8ClampedArray, w: number, h: number) => { data: string } | null;
const jsQR = ((jsQRModule as unknown as { default?: JsQR }).default ?? jsQRModule) as unknown as JsQR;

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`check:join failed: ${what}`);
  console.log(`  ok  ${what}`);
}

/** Draw an on-page QR code SVG onto a canvas and read it with jsQR, as a phone camera would. */
async function readQr(svg: Locator): Promise<string | null> {
  const size = 360;
  const px = await svg.evaluate(async (el, size) => {
    const xml = new XMLSerializer().serializeToString(el);
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml.replace('<svg ', `<svg width="${size}" height="${size}" `))}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, size, size);
    g.drawImage(img, 0, 0, size, size);
    return Array.from(g.getImageData(0, 0, size, size).data);
  }, size);
  return jsQR(new Uint8ClampedArray(px), size, size)?.data ?? null;
}

async function signUp(page: Page, name: string, email: string) {
  await page.waitForLoadState('networkidle'); // the form is hydrated
  await page.fill('input[name=name]', name);
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASSWORD);
  await page.check('input[name=consent]');
  await page.locator('form button[class*=btn]').last().click();
}

const browser = await chromium.launch();
try {
  // 1. The leader starts a group.
  const leaderCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const leader = await leaderCtx.newPage();
  // Sign in first, in case an earlier run on this database made the leader; else sign up. (Trying
  // sign-up first would count a failed sign-up for this IP on every rerun and trip the throttle.)
  await leader.goto(`${BASE}/signin?next=/facilitate/groups`);
  await leader.waitForLoadState('networkidle');
  await leader.fill('input[name=email]', LEADER);
  await leader.fill('input[name=password]', PASSWORD);
  await leader.locator('form button[class*=btn]').last().click();
  const known = await leader.waitForURL((u) => u.pathname === '/facilitate/groups', { timeout: 8_000 }).then(() => true, () => false);
  if (!known) {
    await leader.goto(`${BASE}/signup?next=/facilitate/groups`);
    await signUp(leader, 'Joan Leader-Surname', LEADER);
    await leader.waitForURL((u) => u.pathname === '/facilitate/groups').catch(() => {
      throw new Error(`check:join: the leader did not reach /facilitate/groups (at ${leader.url()}). Start the server with ADMIN_EMAILS including ${LEADER}.`);
    });
  }
  await leader.waitForLoadState('networkidle');
  const groupName = `Tuesday table ${Date.now().toString(36)}`;
  await leader.fill('input[name=name]', groupName);
  await leader.fill('input[name=starts_on]', '2027-01-12');
  await leader.getByRole('button', { name: 'Start a group' }).click();
  const section = leader.locator('section', { has: leader.getByRole('heading', { name: groupName }) });
  // The new group appears when the action revalidates the page; on a slow machine, reload once.
  if (!(await section.waitFor({ timeout: 10_000 }).then(() => true, () => false))) {
    await leader.reload();
    await section.waitFor();
  }
  const code = (await section.locator('.mono.tracking-\\[\\.25em\\]').first().innerText()).trim();
  check(/^[A-HJ-NP-Z2-9]{6}$/.test(code), `the new group has a six-letter code (${code})`);

  // 2. Its QR codes decode to the join link, on the groups page and on the table card.
  const origin = new URL(BASE).origin;
  const link = `${process.env.SITE_URL ?? origin}/join/${code}`;
  const read = await readQr(section.locator('svg.qr-code'));
  // The server builds the link from its own SITE_URL (src/lib/site.ts), which defaults to
  // localhost:3000: a QR code that reads the right code on another origin means the server was
  // started without SITE_URL=${BASE}, not that the page is broken. Say so instead of a bare failure.
  if (read && read !== link && read.endsWith(`/join/${code}`))
    throw new Error(`check:join: the QR code reads ${read}, not ${link}. Start the server with SITE_URL=${origin} (and run the check with the same SITE_URL).`);
  check(read === link, `the groups page QR code reads ${link}`);
  await section.getByRole('link', { name: 'Print table card' }).click();
  await leader.waitForURL(/\/card$/);
  const card = leader.locator('.table-card').first();
  check((await readQr(card.locator('svg.qr-code'))) === link, 'the table card QR code reads the same link');
  const cardText = await card.innerText();
  check(cardText.includes(groupName) && cardText.includes(code) && cardText.includes('Not your notes'), 'the table card shows the name, the code and the privacy sentence');

  // 3. A stranger opens the link, makes an account, comes back and joins.
  const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const guest = await guestCtx.newPage();
  await guest.goto(`${BASE}/join/${code}`);
  check((await guest.getByRole('heading', { level: 1 }).innerText()).trim() === groupName, 'the join page names the group');
  const body = await guest.locator('main, body').first().innerText();
  check(body.includes('Joan') && !body.includes('Surname'), 'it shows the leader by first name only');
  check(body.includes('Not your notes, and not your answer to where you are with following Jesus'), 'it shows the privacy sentence');
  await guest.getByRole('link', { name: 'Create a free account' }).click();
  await guest.waitForURL((u) => u.pathname === '/signup');
  const guestName = `New Guest ${Date.now().toString(36)}`;
  await signUp(guest, guestName, `join-guest-${Date.now()}@example.test`);
  await guest.waitForURL((u) => u.pathname === `/join/${code}`);
  check(true, 'sign-up came straight back to the join link');
  await guest.waitForLoadState('networkidle');
  await guest.getByRole('button', { name: 'Join this group' }).click();
  await guest.getByText('You’re in.').waitFor();
  check(true, 'one tap joins, and the page says so');

  // 4. The leader sees them.
  await leader.goto(`${BASE}/facilitate/groups`);
  // Each member's name is the row header of the group's progress grid.
  await section.getByRole('rowheader', { name: guestName }).waitFor({ timeout: 5000 });
  check(true, 'the new member appears in the leader’s group');

  // 5. An unknown code is a real, friendly 404.
  const res = await guest.goto(`${BASE}/join/ZZZZZ9`);
  check(res?.status() === 404, 'an unknown code returns 404');
  // Next.js sends a page-level notFound() as a 404 with an empty HTML shell and draws the not-found
  // UI on the client (the same for every route here), so wait for it rather than reading it at once.
  // On a slow CI runner the page was checked before it had drawn.
  const heading = await guest
    .getByRole('heading', { level: 1, name: 'That group link didn’t work.' })
    .waitFor({ timeout: 15_000 })
    .then(() => 'That group link didn’t work.', async () => (await guest.getByRole('heading', { level: 1 }).first().innerText().catch(() => '')).trim());
  if (heading !== 'That group link didn’t work.') console.log(`  the 404 page said: ${JSON.stringify((await guest.locator('body').innerText()).slice(0, 600))}`);
  check(heading === 'That group link didn’t work.', 'and says so plainly');

  await leaderCtx.close();
  await guestCtx.close();
  console.log('Join link OK.');
} finally {
  await browser.close();
}
