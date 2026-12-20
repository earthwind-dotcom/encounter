/**
 * A group's forum, end to end in a real browser (src/lib/forum.ts): a leader's group, two members and an
 * outsider; a conversation with a link and some markup in it; replies, unread counts, editing, reporting;
 * the admin hides a post and shows it again; a member leaves, keeps then deletes their posts; the outsider
 * gets the same 404 as for a group that was never there. Nothing sideways at 320-1280 and axe (WCAG A/AA)
 * on every screen. Screenshots go to SHOTS.
 *
 *   ADMIN_EMAILS=a11y-admin@example.test PGLITE_DIR=$(mktemp -d) npx next start -p 6100 &
 *   then   BASE=http://localhost:6100 npm run check:forum
 *
 * Local servers only: it signs up throwaway accounts.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { joinGroup, makeGroup, replyTo, report, signInAdmin, startThread } from './forum-fixture.mts';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:forum runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const stamp = Date.now().toString(36);

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`check:forum failed: ${what}`);
  console.log(`  ok  ${what}`);
}

const browser = await chromium.launch();
async function person(name: string): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', locale: 'en-US' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=/account`);
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=name]', name);
  await page.fill('input[name=email]', `forum-${name.split(' ')[0].toLowerCase()}-${stamp}@example.test`);
  await page.fill('input[name=password]', `forum-check-${stamp}`);
  await page.check('input[name=consent]');
  await page.locator('form button[class*=btn]').last().click();
  await page.waitForURL((u) => u.pathname === '/account');
  return { ctx, page };
}

/**
 * Looks at a page at four widths, light and dark: fits the screen and axe clean. With SHOTS it takes a
 * picture of every one; without (CI) it opens the widest and narrowest, since check:a11y and
 * check:layout sweep these screens too.
 */
async function look(ctx: BrowserContext, path: string, name: string, langs: readonly string[] = ['en', 'es']) {
  for (const lang of langs) {
    for (const scheme of ['light', 'dark'] as const) {
      for (const width of SHOTS ? [320, 390, 768, 1280] : [320, 1280]) {
        const c = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce', storageState: await ctx.storageState() });
        await c.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
        const p = await c.newPage();
        await p.goto(BASE + path, { waitUntil: 'networkidle' });
        const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const where = `${name} ${lang} ${scheme} ${width}`;
        if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}-${lang}-${scheme}-${width}.png`, fullPage: true });
        if (wide > 0) throw new Error(`check:forum failed: ${where} is ${wide}px too wide`);
        await p.addScriptTag({ path: axePath });
        const bad = await p.evaluate(async () => {
          // @ts-expect-error axe is injected above
          const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] });
          return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
        });
        if (bad.length) throw new Error(`check:forum failed: ${where}: ${bad.join('; ')}`);
        await c.close();
      }
    }
  }
  console.log(`  ok  ${name}: fits ${SHOTS ? '320 to 1280' : 'the screen'}, axe clean, light and dark`);
}

try {
  const admin = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', locale: 'en-US' });
  const a = await admin.newPage();
  check(await signInAdmin(a, BASE), 'the admin signs in (start the server with ADMIN_EMAILS=a11y-admin@example.test)');
  const { id, code } = await makeGroup(a, BASE, `Thursday table ${stamp}`);
  const ana = await person('Ana Morales');
  const ben = await person('Ben Whitfield');
  const zoe = await person('Zoe Outsider');
  for (const p of [ana, ben]) await joinGroup(p.page, BASE, code);
  await look(ana.ctx, `/groups/${id}`, 'empty');

  // The printed table card carries the forum's promise too: every word fits inside the cut lines.
  // 758px is a letter page inside its margins.
  const paper = await browser.newContext({ viewport: { width: 758, height: 1000 }, storageState: await admin.storageState() });
  for (const lang of ['en', 'es']) {
    await paper.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    const p = await paper.newPage();
    await p.goto(`${BASE}/facilitate/groups/${id}/card`, { waitUntil: 'networkidle' });
    await p.locator('.table-card-name').first().evaluate((e) => (e.textContent = 'Wednesday night at the old public library'));
    await p.emulateMedia({ media: 'print' });
    check(await p.locator('.table-card').first().evaluate((e) => e.scrollHeight <= e.clientHeight), `the table card prints whole (${lang})`);
    await p.close();
  }
  await paper.close();

  // An outsider can't tell the group is there.
  // The browser sets a missing page's title a moment after the load, so each is read once it has settled.
  const missing = async (path: string) => {
    const res = await zoe.page.goto(`${BASE}${path}`);
    await zoe.page.waitForFunction(() => document.title !== '', undefined, { timeout: 5000 }).catch(() => {});
    await zoe.page.waitForLoadState('networkidle');
    return { status: res?.status(), title: await zoe.page.title(), named: (await zoe.page.content()).includes('Thursday') };
  };
  const real = await missing(`/groups/${id}`);
  const none = await missing('/groups/999999');
  check(real.status === 404 && none.status === 404 && real.title === none.title && real.title === 'Group forum · Encounter' && !real.named, `an outsider gets the same 404 as for a group that was never there (${JSON.stringify([real, none])})`);

  const t1 = await startThread(ana.page, BASE, id, 'The father running still gets me', 'I’ve heard this story my whole life, and I never noticed that he runs before the son says a word.\n\nDid anyone else hear it differently this week? I read this too: https://example.org/prodigal and <b>it helped</b>.', 4);
  const body = ana.page.locator('[data-post-body]').first();
  check((await body.locator('a').count()) === 1 && (await body.locator('b').count()) === 0 && (await body.innerText()).includes('<b>it helped</b>'), 'a post is plain text: the address is a link, the markup is just letters');
  await startThread(ana.page, BASE, id, 'Who can bring bread on Thursday?', 'I have the soup covered.');

  await ben.page.goto(`${BASE}/you`);
  check((await ben.page.locator('[data-forum-doors] [data-unread]').getAttribute('data-unread')) === '2', 'your page shows two new posts');
  if (SHOTS) await ben.page.screenshot({ path: `${SHOTS}/you-1280.png`, fullPage: true });
  await replyTo(ben.page, BASE, id, t1, 'Yes. I always pictured him waiting on the porch with his arms folded. Turns out that was my dad, not the one in the story.');
  await ben.page.waitForLoadState('networkidle');
  await ben.page.goto(`${BASE}/you`);
  check((await ben.page.locator('[data-forum-doors] [data-unread]').getAttribute('data-unread')) === '1', 'opening a conversation marks it read');

  // Editing keeps the words, and says so.
  await ben.page.goto(`${BASE}/groups/${id}/${t1}`);
  await ben.page.waitForLoadState('networkidle');
  await ben.page.locator('[data-tool=edit]').click();
  await ben.page.locator('textarea[name=body]').first().fill('Yes. I always pictured him on the porch with his arms folded. Turns out that was my dad, not the one in the story.');
  await ben.page.getByRole('button', { name: 'Save changes' }).click();
  await ben.page.getByText('edited').first().waitFor();
  check((await ben.page.locator('[data-post-body]').last().innerText()).includes('on the porch'), 'a post can be edited, and says it was');

  // A dropped connection keeps what was typed.
  await ben.ctx.setOffline(true);
  await ben.page.fill('[data-forum-reply] textarea[name=body]', 'Still here after the wifi drops');
  await ben.page.locator('[data-forum-reply] button').click();
  await ben.page.locator('[data-forum-reply] [role=alert]').waitFor();
  check((await ben.page.inputValue('[data-forum-reply] textarea[name=body]')) === 'Still here after the wifi drops', 'a reply that can’t be sent keeps its words');
  await ben.ctx.setOffline(false);

  await replyTo(a, BASE, id, t1, 'That’s worth a whole evening. Bring it Thursday if you’re willing.');
  await report(ben.page, BASE, id, t1, 'private', 'She may not have meant to share that much.');
  check((await ana.page.goto(`${BASE}/facilitate/forum-reports`))?.status() === 404, 'a member can’t open the reports');
  await look(ana.ctx, `/groups/${id}`, 'list');
  await look(ana.ctx, `/groups/${id}/new`, 'new');
  await look(ben.ctx, `/groups/${id}/${t1}`, 'thread');
  await look(ana.ctx, `/groups/${id}/leave`, 'leave');
  await look(ana.ctx, '/groups/posts', 'posts');
  await look(admin, '/facilitate/forum-reports', 'reports');
  await look(admin, `/facilitate/groups/${id}`, 'leader', ['en']);
  await look(ana.ctx, '/you', 'you');
  await look(ana.ctx, '/account', 'account', ['en']);

  // The admin hides it; the member sees only that it's hidden; then it comes back.
  const queued = a.locator('[data-report]', { hasText: `Thursday table ${stamp}` });
  const moderate = async (why: string, button: string) => {
    await queued.locator('input[name=reason]').fill(why);
    await queued.getByRole('button', { name: button }).click();
  };
  await a.goto(`${BASE}/facilitate/forum-reports`);
  await a.waitForLoadState('networkidle');
  await moderate('Asked Ana first', 'Hide this post');
  await queued.waitFor({ state: 'detached' });
  await ana.page.goto(`${BASE}/groups/${id}/${t1}`);
  const seen = await ana.page.locator('main').innerText();
  check(seen.includes('An Encounter admin hid this post.') && !seen.includes('The father running') && !seen.includes('my whole life'), 'hiding leaves a placeholder and none of the words');
  if (SHOTS) await ana.page.screenshot({ path: `${SHOTS}/hidden-1280.png`, fullPage: true });
  await a.goto(`${BASE}/facilitate/forum-reports?show=handled`);
  await a.waitForLoadState('networkidle');
  if (SHOTS) await a.screenshot({ path: `${SHOTS}/handled-1280.png`, fullPage: true });
  await moderate('Ana is fine with it', 'Show this post again');
  await queued.getByText('showed it again').waitFor();
  await ana.page.reload();
  check((await ana.page.locator('main').innerText()).includes('my whole life'), 'an admin can show it again');

  // Leaving: the posts stay, with a way to delete them; the forum is shut.
  await ana.page.goto(`${BASE}/groups/${id}/leave`);
  await ana.page.waitForLoadState('networkidle');
  await ana.page.getByRole('button', { name: 'Leave the group' }).click();
  await ana.page.getByText('You’ve left the group.').waitFor();
  check((await ana.page.goto(`${BASE}/groups/${id}/${t1}`))?.status() === 404, 'leaving shuts the forum at once');
  await ana.page.goto(`${BASE}/groups/posts`);
  await ana.page.waitForLoadState('networkidle');
  check((await ana.page.locator('[data-left-posts] [data-my-post]').count()) === 2, 'what they wrote is still on their own page');
  if (SHOTS) await ana.page.screenshot({ path: `${SHOTS}/posts-left-1280.png`, fullPage: true });
  await ana.page.getByRole('button', { name: 'Delete all of these' }).click();
  await ana.page.getByRole('button', { name: 'Yes, delete it' }).click();
  await ana.page.getByText('You haven’t posted in a forum.').waitFor();
  await ben.page.goto(`${BASE}/groups/${id}/${t1}`);
  const after = await ben.page.locator('main').innerText();
  check(after.includes('The person who wrote this deleted it.') && after.includes('on the porch'), 'deleting leaves the replies and a plain gap');
  await look(ben.ctx, `/groups/${id}/${t1}`, 'deleted', ['en']);
  console.log('Forum OK.');
} finally {
  await browser.close();
}
