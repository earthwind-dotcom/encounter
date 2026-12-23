/**
 * A lesson's film plays from YouTube, and only once the reader asks (docs/MEDIA.md), in a real
 * browser. For every lesson whose `media` block is `kind: youtube`, in English and Spanish, on a
 * phone and a desktop:
 *
 * - before play: the poster and the play button under it are there, the picture is not a second
 *   stop for the keyboard, no frame is on the page, and not one request has left for another site
 *   (the privacy page's promise: procYouTube);
 * - it fits: no sideways scroll at 320, 390 and 1280, the play button and the link beside it
 *   neither overlap nor cut off their words, the film keeps its gap from the passage, both targets
 *   are 44px or more, axe AA holds in light and dark;
 * - play from the keyboard: the one frame is YouTube's privacy-enhanced player for that film, in
 *   the page's language, the Content-Security-Policy lets it in, nothing else of YouTube's or
 *   anyone's is asked for, and the keyboard is on the player.
 *
 * YouTube itself is never reached: every request to another site is answered here with an empty
 * page, and counted. With no film in content/ yet it says so and passes.
 *
 *   PGLITE_DIR=$(mktemp -d) npx next dev -p 4733 &
 *   then   BASE=http://localhost:4733 npm run check:video        (SHOTS=<dir> saves screenshots)
 *
 * Local servers only: it signs up a throwaway account when a film sits on a lesson that needs one.
 */
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { chromium, type Browser, type BrowserContext } from 'playwright';
import { YOUTUBE_EMBED_ORIGIN, youtubeEmbedUrl } from '../src/components/lms/youtube.ts';

const BASE = process.env.BASE ?? 'http://localhost:4733';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:video runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS ?? '';
const PASSWORD = 'video-check-password';
/** Open without an account (src/lib/access.ts); the six kinds-of-writing courses also need a group. */
const OPEN = new Set(['/course/1', '/study/1']);
const NEEDS_GROUP = (route: string) => /^\/study\/(\d+)$/.test(route) && Number(route.split('/')[2]) > 14;

interface Film { route: string; lang: 'en' | 'es'; id: string; subtitles: boolean; poster: boolean }
function films(): Film[] {
  const out: Film[] = [];
  for (const [dir, re, base] of [['content/course', /^session-(\d+)(\.es)?\.md$/, '/course'], ['content/study', /^lesson-(\d+)(\.es)?\.md$/, '/study']] as const) {
    for (const f of readdirSync(dir).sort()) {
      const m = re.exec(f);
      if (!m) continue;
      const media = matter(readFileSync(`${dir}/${f}`, 'utf8')).data.media;
      if (media?.kind === 'youtube') out.push({ route: `${base}/${Number(m[1])}`, lang: m[2] ? 'es' : 'en', id: String(media.id), subtitles: media.subtitles === true, poster: !!media.poster });
    }
  }
  return out;
}

const failures: string[] = [];
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
if (!existsSync(axePath)) failures.push('axe-core is not installed (npm ci)');

async function signUp(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/signup?next=/account`);
  await page.waitForLoadState('networkidle');
  await page.fill('input[name=name]', 'Video Check');
  await page.fill('input[name=email]', `video-check-${Date.now()}@example.test`);
  await page.fill('input[name=password]', PASSWORD);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/account', { timeout: 30_000 }), page.locator('form button[class*=btn]').last().click()]);
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

async function one(browser: Browser, film: Film, width: number, state?: Awaited<ReturnType<BrowserContext['storageState']>>) {
  const at = `${film.lang === 'en' ? '' : `/${film.lang}`}${film.route}`;
  const where = `${at} at ${width}`;
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', storageState: state });
  // Everything asked of another site is counted, and answered here: YouTube is never reached.
  const away: string[] = [];
  await ctx.route((url) => url.origin !== BASE && /^https?:$/.test(url.protocol), (route) => {
    away.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stand-in</title>' });
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto(`${BASE}${at}`, { waitUntil: 'networkidle' });

  const fig = page.locator('[data-lesson-video="youtube"]');
  if ((await fig.count()) !== 1) { failures.push(`${where}: ${await fig.count()} YouTube films on the page, expected 1`); return ctx.close(); }
  // The button in the bar is the one a keyboard meets; the picture plays too, for a mouse or a thumb.
  const play = fig.locator('button[data-play]');
  const poster = fig.locator('button[data-poster]');
  const link = fig.locator('a');

  // Before play.
  if (await page.locator('iframe').count()) failures.push(`${where}: a frame is on the page before play`);
  if (away.length) failures.push(`${where}: asked another site before play: ${away.slice(0, 3).join(', ')}`);
  if ((await play.count()) !== 1 || (await poster.count()) !== 1) { failures.push(`${where}: no play button and poster to press`); return ctx.close(); }
  if (film.poster && !(await poster.locator('img').count())) failures.push(`${where}: the poster is missing`);
  if ((await poster.getAttribute('tabindex')) !== '-1' || (await poster.getAttribute('aria-hidden')) !== 'true') failures.push(`${where}: the picture is a second stop for the keyboard`);
  if (!(await play.innerText()).trim()) failures.push(`${where}: the play button has no words`);
  if ((await link.getAttribute('href')) !== `https://www.youtube.com/watch?v=${film.id}`) failures.push(`${where}: "Watch on YouTube" goes to ${await link.getAttribute('href')}`);
  for (const [name, el] of [['play button', play], ['"Watch on YouTube"', link]] as const) {
    const box = await el.boundingBox();
    if (!box || box.height < 44 || box.width < 44) failures.push(`${where}: the ${name} is ${Math.round(box?.width ?? 0)}x${Math.round(box?.height ?? 0)}, under 44px`);
  }
  await page.addScriptTag({ path: axePath });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
    await page.evaluate((d) => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
    for (const w of width === 390 ? [390, 320] : [width]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(120);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(`${at}: scrolls sideways at ${w}`);
      // The play button's words and the link beside it: neither cut off, neither under the other.
      const [a, b] = [await play.boundingBox(), await link.boundingBox()];
      if (a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) failures.push(`${at}: the play button and "Watch on YouTube" overlap at ${w}`);
      if (await play.evaluate((el) => [el, ...el.querySelectorAll('span:not(.sr-only)')].some((x) => x.scrollWidth > x.clientWidth + 1))) failures.push(`${at}: the play button's words are cut off at ${w}`);
      // The lesson column's gap holds on both sides of the film.
      const gap = await fig.evaluate((el) => {
        const next = el.nextElementSibling?.getBoundingClientRect();
        return next ? Math.round(next.top - el.getBoundingClientRect().bottom) : 99;
      });
      if (gap < 12) failures.push(`${at}: the film sits ${gap}px from what follows it at ${w}`);
    }
    await page.setViewportSize({ width, height: 900 });
    const bad = await page.evaluate(async () => {
      // @ts-expect-error axe is injected above
      const r = await window.axe.run('[data-lesson-video]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
      return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes[0].target.join(' ')})`);
    });
    if (bad.length) failures.push(`${where}${dark ? ' dark' : ''}: ${bad.join('; ')}`);
    if (SHOTS) {
      await fig.scrollIntoViewIfNeeded();
      await fig.screenshot({ path: `${SHOTS}/video-${film.lang}-${film.route.replace(/\W+/g, '_')}-${width}${dark ? '-dark' : ''}.png` });
    }
  }
  if (away.length) failures.push(`${where}: asked another site before play: ${away.slice(0, 3).join(', ')}`);

  // Play, from the keyboard.
  await play.focus();
  await page.keyboard.press('Enter');
  const frame = fig.locator('iframe');
  await frame.waitFor({ state: 'attached', timeout: 5_000 }).catch(() => failures.push(`${where}: no player after pressing play`));
  if (await frame.count()) {
    const want = youtubeEmbedUrl(film.id, film.lang, film.subtitles);
    const src = await frame.getAttribute('src');
    if (src !== want) failures.push(`${where}: the player is ${src}, expected ${want}`);
    await page.waitForTimeout(400);
    if (!away.includes(want)) failures.push(`${where}: the player was never asked for (blocked by the Content-Security-Policy?)`);
    const others = away.filter((u) => new URL(u).origin !== YOUTUBE_EMBED_ORIGIN);
    if (others.length) failures.push(`${where}: after play, asked more than the player: ${others.slice(0, 3).join(', ')}`);
    const csp = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
    if (csp.length) failures.push(`${where}: Content-Security-Policy refused ${csp.join(', ')}`);
    if (!(await page.evaluate(() => document.activeElement?.tagName === 'IFRAME'))) failures.push(`${where}: the keyboard is not on the player after play`);
    if (!(await frame.getAttribute('title'))?.trim()) failures.push(`${where}: the player has no title`);
    if ((await play.count()) || (await poster.count())) failures.push(`${where}: the play button is still there beside the player`);
  }
  await ctx.close();
}

const all = films();
if (!all.length) {
  console.log('check:video OK: no lesson has a YouTube film yet, so there is nothing to open');
  process.exit(0);
}
const skipped = all.filter((f) => NEEDS_GROUP(f.route));
const todo = all.filter((f) => !NEEDS_GROUP(f.route));
const browser = await chromium.launch();
const state = todo.some((f) => !OPEN.has(f.route)) ? await signUp(browser) : undefined;
for (const film of todo) for (const width of [390, 1280]) await one(browser, film, width, OPEN.has(film.route) ? undefined : state);
await browser.close();
if (failures.length) { console.error(`check:video failed:\n  ${[...new Set(failures)].join('\n  ')}`); process.exit(1); }
console.log(`check:video OK: ${todo.length} film${todo.length === 1 ? '' : 's'} (${todo.map((f) => `${f.lang}${f.route}`).join(', ')}), 390 and 1280, light and dark${skipped.length ? `; not opened, they need a group: ${skipped.map((f) => f.route).join(', ')}` : ''}`);
