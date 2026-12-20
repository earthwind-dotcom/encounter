/**
 * Connecting Claude, end to end in a real browser (docs/CLAUDE-CONNECTOR.md): Claude is refused and told where to sign
 * in; an admin arrives signed out, signs in and approves; Claude reads and writes; the admin undoes it on
 * /facilitate/claude and disconnects. A learner on the same link is told it isn't for them and gets no code, and the
 * Claude page is a 404 for them. Axe (WCAG A/AA) and no sideways scroll on both screens, EN/ES, light/dark, 390/1280.
 * Screenshots go to SHOTS.
 *
 *   ADMIN_EMAILS=claude-admin@example.test PGLITE_DIR=$(mktemp -d) SITE_URL=http://localhost:4147 npx next start -p 4147 &
 *   then   BASE=http://localhost:4147 npm run check:claude
 *
 * Local servers only: it signs up throwaway accounts. The real claude.ai is never contacted: the name points nowhere.
 */
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:4147';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:claude runs against a local server only, not ${BASE}`);
const ADMIN = process.env.CLAUDE_ADMIN ?? 'claude-admin@example.test';
const PASSWORD = 'claude-check-password';
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
const stamp = Date.now().toString(36);
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`check:claude failed: ${what}`);
  console.log(`  ok  ${what}`);
}

/** Both languages, both schemes, both widths: no sideways scroll, no axe violation, and a picture. */
async function look(page: Page, path: string, name: string) {
  for (const lang of ['en', 'es'] as const) {
    await page.context().addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await page.goto(BASE + path, { waitUntil: 'networkidle' });
        const where = `${name} ${lang} ${scheme} ${width}`;
        check((await page.evaluate(() => document.documentElement.scrollWidth)) <= width, `${where}: no sideways scroll`);
        await page.addScriptTag({ path: axePath });
        const bad = await page.evaluate(async () => {
          // @ts-expect-error axe is injected above
          const r = await window.axe.run(document.querySelector('main') ?? document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
          return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
        });
        check(!bad.length, `${where}: no axe violations${bad.length ? `: ${bad.join('; ')}` : ''}`);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${lang}-${scheme}-${width}.png`, fullPage: true });
      }
    }
  }
  await page.context().addCookies([{ name: 'enc_lang', value: 'en', url: BASE }]);
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
}

const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP claude.ai 127.0.0.1:9'] });
try {
  const newPage = async () => (await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })).newPage();
  const signUp = async (page: Page, name: string, email: string) => {
    await page.waitForLoadState('networkidle');
    await page.fill('input[name=name]', name);
    await page.fill('input[name=email]', email);
    await page.fill('input[name=password]', PASSWORD);
    await page.check('input[name=consent]');
    await page.locator('form button[class*=btn]').last().click();
  };
  // The admin's account exists before any of this (made once per database).
  {
    const page = await newPage();
    await page.goto(`${BASE}/signup?next=/account`);
    await signUp(page, 'Ada Sample', ADMIN);
    await page.waitForURL((u) => u.pathname === '/account', { timeout: 8_000 }).catch(() => {});
    await page.context().close();
  }

  // 1. Claude finds out how to sign in, and registers itself.
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => fetch(BASE + path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers } });
  const refused = await post('/api/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' });
  check(refused.status === 401, 'Claude without a token is refused');
  const meta = new URL(refused.headers.get('www-authenticate')!.match(/resource_metadata="([^"]+)"/)![1]);
  const resource = await (await fetch(BASE + meta.pathname)).json();
  const as = await (await fetch(`${BASE}/.well-known/oauth-authorization-server`)).json();
  check(resource.resource === `${BASE}/api/mcp` && as.code_challenge_methods_supported[0] === 'S256', 'and told where to sign in');
  const verifier = randomBytes(40).toString('base64url');
  const reg = await (await post('/api/oauth/register', { client_name: 'Claude', redirect_uris: [CALLBACK], token_endpoint_auth_method: 'none' })).json();
  const ask = `/oauth/start?${new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: CALLBACK, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', state: 'xyz', scope: 'encounter', resource: resource.resource })}`;
  const arrive = async (page: Page) => {
    await page.route('https://claude.ai/start', (r) => r.fulfill({ contentType: 'text/html', body: `<a id="go" href="${BASE}${ask}">Connect</a>` }));
    await page.goto('https://claude.ai/start');
    await page.click('#go');
  };

  // 2. A learner follows the same link: told kindly, and nothing is made.
  const learner = await newPage();
  await learner.goto(`${BASE}/signup?next=/account`);
  await signUp(learner, 'Theo Sample', `claude-learner-${stamp}@example.test`);
  await learner.waitForURL((u) => u.pathname === '/account');
  check((await learner.getByRole('link', { name: 'Open the Claude page' }).count()) === 0, 'a learner’s account page doesn’t mention Claude');
  await arrive(learner);
  await learner.waitForURL((u) => u.pathname === '/oauth/authorize');
  await learner.getByRole('heading', { name: 'Claude is for admins here.' }).waitFor();
  check((await learner.getByRole('button', { name: 'Connect Claude' }).count()) === 0, 'a learner is told it isn’t for them, with nothing to approve');
  check((await learner.goto(`${BASE}/facilitate/claude`))?.status() === 404, 'the Claude page is a 404 for a learner');
  await learner.context().close();

  // 3. The admin arrives signed out, signs in, and lands back on the question.
  const page = await newPage();
  await arrive(page);
  await page.waitForURL((u) => u.pathname === '/signin');
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=email]', ADMIN);
  await page.fill('input[name=password]', PASSWORD);
  await page.locator('form button[class*=btn]').last().click();
  await page.waitForURL((u) => u.pathname === '/oauth/authorize');
  await page.getByRole('heading', { name: 'Connect Claude?' }).waitFor();
  check(true, 'the waiting request survives signing in');
  // Approve straight from here: no new document since the sign-in page, so this is that page's policy at work.
  const going = page.waitForRequest((r) => r.url().startsWith(CALLBACK), { timeout: 8_000 });
  await page.getByRole('button', { name: 'Connect Claude' }).click();
  const back = new URL((await going).url());
  check(back.searchParams.get('state') === 'xyz' && back.searchParams.get('code'), 'approving goes back to Claude with a code');
  const token = await (await fetch(`${BASE}/api/oauth/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: back.searchParams.get('code')!, redirect_uri: CALLBACK, client_id: reg.client_id, code_verifier: verifier }) })).json();
  check(token.access_token, 'the code becomes a token');

  // 4. Claude works.
  let n = 1;
  const rpc = async (method: string, params: object = {}) => {
    const r = await post('/api/mcp', { jsonrpc: '2.0', id: ++n, method, params }, { authorization: `Bearer ${token.access_token}` });
    return { status: r.status, body: r.ok ? await r.json() : null };
  };
  const run = async (name: string, args: object = {}) => {
    const { body } = await rpc('tools/call', { name, arguments: args });
    const out = JSON.parse(body.result.content[0].text);
    if (body.result.isError) throw new Error(`${name}: ${out.error}`);
    return out;
  };
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '1' } });
  check(/No em dashes/.test(init.body.result.instructions), 'Claude gets the house rules');
  const { tools } = (await rpc('tools/list')).body.result;
  check(tools.length > 25 && tools.every((t: { annotations: object }) => 'readOnlyHint' in t.annotations), `${tools.length} tools, each marked as reading or changing`);
  check((await run('overview')).connected_as === 'Ada Sample', 'Claude starts with the overview');
  check((await run('read_content', { page: '/course/3' })).source.length > 1000, 'it reads a page’s source on the built server');
  const group = `Thursday table ${stamp}`;
  await run('create_group', { name: group, starts_on: '2026-01-08' });
  await run('update_group', { group, time: '18:30', place: 'Room 4' });
  await run('suggest_edit', { page: '/course/3', whats_wrong: 'The second sentence reads stiffly.', suggested_wording: 'He came home at last.' });
  await run('mark_done', { page: '/course/1' });

  // 5. The two screens, looked at.
  await look(page, ask, 'consent');
  await look(page, '/facilitate/claude', 'claude');

  // 6. The admin undoes one, and disconnects.
  await page.goto(`${BASE}/facilitate/claude`, { waitUntil: 'networkidle' });
  const row = page.locator('[data-change]').filter({ hasText: 'Updated your progress' });
  await row.getByRole('button', { name: /^Undo/ }).click();
  await row.getByText('Undone', { exact: true }).waitFor({ timeout: 8_000 });
  check(!JSON.stringify((await run('my_learning')).progress).includes('"done":1'), 'Undo on the page puts it back');
  // The group was changed after it was made, so undoing the making stops and says why.
  const made = page.locator('[data-change]').filter({ hasText: 'Started a group' });
  await made.getByRole('button', { name: /^Undo/ }).click();
  await made.getByRole('alert').waitFor({ timeout: 8_000 });
  check(/changed again since/.test(await made.getByRole('alert').innerText()), 'an undo that would lose newer work stops and says so');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/claude-undone.png`, fullPage: true });
  await page.getByRole('button', { name: 'Disconnect' }).first().click();
  await page.getByRole('heading', { name: 'Connect your Claude' }).waitFor({ timeout: 8_000 });
  check((await rpc('tools/list')).status === 401, 'Disconnect ends it at once');
  await look(page, '/facilitate/claude', 'claude-setup');
  console.log('check:claude passed');
} finally {
  await browser.close();
}
