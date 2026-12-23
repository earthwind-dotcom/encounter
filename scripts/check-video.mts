/**
 * A lesson's film plays in the site's own player, from our bucket, and only once the reader asks
 * (docs/MEDIA.md), in a real browser. For every lesson whose `media` block is a video, in English
 * and Spanish, on a phone and a desktop:
 *
 * - its files are where the block says: posters and captions in public/, the film in the bucket
 *   (asked for once, from here, not from the browser), served as video a player can seek in;
 * - before play: the poster and the play button under it are there, the picture is not a second
 *   stop for the keyboard, the player holds no file, and not one request has left for the bucket
 *   or any other site (the privacy page's promise: procCloudflare);
 * - it fits: the frame is tall on a phone held upright when the film has a tall cut and wide
 *   everywhere else, never taller than the screen; no sideways scroll at 320, 390 and 1280; the
 *   play button's words are not cut off; the film keeps its gap from the passage; axe AA holds in
 *   light and dark;
 * - play from the keyboard: the player takes the cut for that screen, the Content-Security-Policy
 *   lets it in, nothing else is asked of any other site, the film runs and the keyboard is on it.
 *
 * And once, on the first film (one with a tall cut if there is one): the speed button; turn the
 * phone and the other cut takes over at the same moment, turn it back; leave and come back and it
 * picks up where it stopped; a file that does not arrive says so, and "Try again" plays it.
 *
 * In the browser the bucket is never reached: a small stand-in film (scripts/fixtures/film.webm)
 * answers for it, so this runs the same with no network. With no film in content/ yet it says so
 * and passes.
 *
 *   PGLITE_DIR=$(mktemp -d) npx next dev -p 4733 &
 *   then   BASE=http://localhost:4733 npm run check:video
 *   SHOTS=<dir> saves screenshots; NO_BUCKET=1 skips asking the bucket for the files (no network).
 *
 * Local servers only: it signs up a throwaway account when a film sits on a lesson that needs one.
 */
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { isSitePath } from '../src/lib/media.ts';
import { UPRIGHT_PHONE, resumeStorageKey } from '../src/components/lms/film-shape.ts';

const BASE = process.env.BASE ?? 'http://localhost:4733';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:video runs against a local server only, not ${BASE}`);
const SHOTS = process.env.SHOTS ?? '';
const PASSWORD = 'video-check-password';
/** Open without an account (src/lib/access.ts); the six kinds-of-writing courses also need a group. */
const OPEN = new Set(['/course/1', '/study/1']);
const NEEDS_GROUP = (route: string) => /^\/study\/(\d+)$/.test(route) && Number(route.split('/')[2]) > 14;
const STAND_IN = readFileSync(new URL('./fixtures/film.webm', import.meta.url));
/** A phone held upright, a phone on its side, a desktop. */
const SCREEN = { 390: 844, 320: 640, 1280: 900 } as const;
type Width = 390 | 1280;

interface Film { route: string; lang: 'en' | 'es'; file: string; src: string; tall?: string; poster?: string; tallPoster?: string; captions?: string }
function films(): Film[] {
  const out: Film[] = [];
  for (const [dir, re, base] of [['content/course', /^session-(\d+)(\.es)?\.md$/, '/course'], ['content/study', /^lesson-(\d+)(\.es)?\.md$/, '/study']] as const) {
    for (const f of readdirSync(dir).sort()) {
      const m = re.exec(f);
      if (!m) continue;
      const media = matter(readFileSync(`${dir}/${f}`, 'utf8')).data.media;
      if (media?.kind === 'video') out.push({ route: `${base}/${Number(m[1])}`, lang: m[2] ? 'es' : 'en', file: `${dir}/${f}`, src: media.src, tall: media.tall, poster: media.poster, tallPoster: media.tallPoster, captions: media.captions });
    }
  }
  return out;
}

const failures: string[] = [];
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
if (!existsSync(axePath)) failures.push('axe-core is not installed (npm ci)');
/** A file's full address, as the browser asks for it. */
const address = (file: string) => (isSitePath(file) ? `${BASE}${file}` : file);

/** The block's files are where it says: small ones in public/, the film in the bucket. */
async function filesAreThere(film: Film) {
  for (const [name, file] of [['src', film.src], ['tall', film.tall], ['poster', film.poster], ['tallPoster', film.tallPoster], ['captions', film.captions]] as const) {
    if (!file) continue;
    if (isSitePath(file)) {
      if (!existsSync(`public${file}`)) failures.push(`${film.file}: ${name} is ${file}, and public${file} is not there`);
      else if (name === 'captions' && !readFileSync(`public${file}`, 'utf8').startsWith('WEBVTT')) failures.push(`${film.file}: ${file} is not a WebVTT captions file`);
      continue;
    }
    if (process.env.NO_BUCKET) continue;
    try {
      const res = await fetch(file, { method: 'HEAD' });
      const type = res.headers.get('content-type') ?? '';
      if (res.status !== 200) failures.push(`${film.file}: ${name} is not in the bucket (${res.status} for ${file}). Upload it with npm run film:upload`);
      else if (!type.startsWith('video/')) failures.push(`${film.file}: the bucket serves ${file} as "${type}", not as video`);
      else if (res.headers.get('accept-ranges') !== 'bytes') failures.push(`${film.file}: ${file} cannot be skipped through (no byte ranges)`);
      if (res.headers.get('set-cookie')) failures.push(`${film.file}: the bucket set a cookie with ${file}; the privacy page says it gets nothing to know a reader by`);
    } catch (e) {
      failures.push(`${film.file}: could not reach the bucket for ${file} (${(e as Error).message}); NO_BUCKET=1 skips this when there is no network`);
    }
  }
}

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

/** What the player holds and is doing. */
const playerState = (page: Page) =>
  page.locator('[data-lesson-film] video').evaluate((v: HTMLVideoElement) => ({
    file: v.currentSrc, paused: v.paused, at: v.currentTime, rate: v.playbackRate, controls: v.controls, focused: document.activeElement === v, tracks: v.textTracks.length, failed: v.error?.code ?? 0,
  }));
const running = (page: Page, past = 0.2) =>
  page.waitForFunction((t) => { const v = document.querySelector<HTMLVideoElement>('[data-lesson-film] video'); return !!v && !v.paused && v.currentTime > t; }, past, { timeout: 8_000 }).then(() => true, () => false);
const holds = (page: Page, file: string) =>
  page.waitForFunction((f) => document.querySelector<HTMLVideoElement>('[data-lesson-film] video')?.currentSrc === f, file, { timeout: 6_000 }).then(() => true, () => false);
const frame = (page: Page) => page.locator('[data-stage]').evaluate((el) => { const r = el.getBoundingClientRect(); return { ratio: r.width / r.height, height: r.height, top: r.top }; });

async function one(browser: Browser, film: Film, width: Width, deep: boolean, state?: Awaited<ReturnType<BrowserContext['storageState']>>) {
  const at = `${film.lang === 'en' ? '' : `/${film.lang}`}${film.route}`;
  const where = `${at} at ${width}`;
  const upright = width === 390;
  const wide = address(film.src);
  const tall = film.tall ? address(film.tall) : undefined;
  const mine = new Set([wide, tall]);
  const ctx = await browser.newContext({ viewport: { width, height: SCREEN[width] }, reducedMotion: 'reduce', storageState: state });
  // Everything asked of another site is counted, and answered here: the bucket is never reached.
  // The film's own files get the stand-in film, in pieces when the player asks for pieces.
  const away: string[] = [];
  const asked: string[] = [];
  let missing = false;
  await ctx.route((url) => mine.has(url.href) || (url.origin !== BASE && /^https?:$/.test(url.protocol)), (route) => {
    const url = route.request().url();
    if (!mine.has(url)) {
      away.push(url);
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stand-in</title>' });
    }
    asked.push(url);
    if (missing) return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not here' });
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? '');
    const headers = { 'content-type': 'video/webm', 'accept-ranges': 'bytes' };
    if (!range) return route.fulfill({ status: 200, headers, body: STAND_IN });
    const from = Number(range[1]);
    const to = range[2] ? Math.min(Number(range[2]), STAND_IN.length - 1) : STAND_IN.length - 1;
    return route.fulfill({ status: 206, headers: { ...headers, 'content-range': `bytes ${from}-${to}/${STAND_IN.length}` }, body: STAND_IN.subarray(from, to + 1) });
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto(`${BASE}${at}`, { waitUntil: 'networkidle' });

  const fig = page.locator('[data-lesson-film]');
  if ((await fig.count()) !== 1) { failures.push(`${where}: ${await fig.count()} films on the page, expected 1`); return ctx.close(); }
  // The button in the bar is the one a keyboard meets; the picture plays too, for a mouse or a thumb.
  const play = fig.locator('button[data-play]');
  const poster = fig.locator('button[data-poster]');
  const video = fig.locator('video');

  // Before play.
  if (asked.length) failures.push(`${where}: asked for the film before play: ${asked[0]}`);
  if (away.length) failures.push(`${where}: asked another site before play: ${away.slice(0, 3).join(', ')}`);
  if ((await play.count()) !== 1 || (await poster.count()) !== 1) { failures.push(`${where}: no play button and poster to press`); return ctx.close(); }
  const before = await video.evaluate((v: HTMLVideoElement) => ({ file: v.currentSrc || v.getAttribute('src') || '', preload: v.preload, controls: v.controls, frames: document.querySelectorAll('iframe').length }));
  if (before.file) failures.push(`${where}: the player holds ${before.file} before play`);
  if (before.preload !== 'none') failures.push(`${where}: the player preloads (${before.preload}), so it would ask the bucket before play`);
  if (before.controls) failures.push(`${where}: the player's own controls show before play, beside our play button`);
  if (before.frames) failures.push(`${where}: a frame is on the page`);
  if ((await poster.getAttribute('tabindex')) !== '-1' || (await poster.getAttribute('aria-hidden')) !== 'true') failures.push(`${where}: the picture is a second stop for the keyboard`);
  if (!(await play.innerText()).trim()) failures.push(`${where}: the play button has no words`);
  const box = await play.boundingBox();
  if (!box || box.height < 44 || box.width < 44) failures.push(`${where}: the play button is ${Math.round(box?.width ?? 0)}x${Math.round(box?.height ?? 0)}, under 44px`);
  if (film.poster) {
    const shown = await poster.locator('img').evaluate((img: HTMLImageElement) => decodeURIComponent(img.currentSrc)).catch(() => '');
    const want = tall && upright ? film.tallPoster! : film.poster;
    if (!shown.includes(want)) failures.push(`${where}: the poster is ${shown || 'missing'}, expected ${want}`);
  }
  if ((await page.evaluate((q) => matchMedia(q).matches, UPRIGHT_PHONE)) !== upright) failures.push(`${where}: this screen ${upright ? 'does not count' : 'counts'} as a phone held upright`);

  await page.addScriptTag({ path: axePath });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
    await page.evaluate((d) => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
    for (const w of upright ? ([390, 320] as const) : ([width] as const)) {
      await page.setViewportSize({ width: w, height: SCREEN[w] });
      await page.waitForTimeout(120);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(`${at}: scrolls sideways at ${w}`);
      // The frame: tall for a tall cut on a phone held upright, wide everywhere else, and never taller than the screen.
      const f = await frame(page);
      const want = tall && upright ? 9 / 16 : 16 / 9;
      if (Math.abs(f.ratio - want) > 0.02) failures.push(`${at}: the frame is ${f.ratio.toFixed(2)} wide for each 1 tall at ${w}, expected ${want.toFixed(2)}`);
      if (f.height > SCREEN[w]) failures.push(`${at}: the frame is ${Math.round(f.height)}px tall on a ${SCREEN[w]}px screen at ${w}`);
      if (await play.evaluate((el) => [el, ...el.querySelectorAll('span:not(.sr-only)')].some((x) => x.scrollWidth > x.clientWidth + 1))) failures.push(`${at}: the play button's words are cut off at ${w}`);
      // The lesson column's gap holds under the film.
      const gap = await fig.evaluate((el) => {
        const next = el.nextElementSibling?.getBoundingClientRect();
        return next ? Math.round(next.top - el.getBoundingClientRect().bottom) : 99;
      });
      if (gap < 12) failures.push(`${at}: the film sits ${gap}px from what follows it at ${w}`);
    }
    await page.setViewportSize({ width, height: SCREEN[width] });
    const bad = await page.evaluate(async () => {
      // @ts-expect-error axe is injected above
      const r = await window.axe.run('[data-lesson-film]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
      return r.violations.map((v: { id: string; nodes: { target: string[] }[] }) => `${v.id} (${v.nodes[0].target.join(' ')})`);
    });
    if (bad.length) failures.push(`${where}${dark ? ' dark' : ''}: ${bad.join('; ')}`);
    if (SHOTS) {
      await fig.scrollIntoViewIfNeeded();
      await fig.screenshot({ path: `${SHOTS}/film-${film.lang}-${film.route.replace(/\W+/g, '_')}-${width}${dark ? '-dark' : ''}.png` });
    }
  }
  if (asked.length || away.length) failures.push(`${where}: asked for ${[...asked, ...away][0]} before play`);

  // Play, from the keyboard.
  const first = tall && upright ? tall : wide;
  const press = async () => { await play.focus(); await page.keyboard.press('Enter'); };
  await press();
  if (!(await holds(page, first))) { failures.push(`${where}: after play the player holds ${(await playerState(page)).file || 'nothing'}, expected ${first}`); return ctx.close(); }
  if (!(await running(page))) failures.push(`${where}: the film is not running after play`);
  const now = await playerState(page);
  if (!asked.includes(first)) failures.push(`${where}: the film was never asked for (blocked by the Content-Security-Policy?)`);
  if (asked.some((u) => u !== first)) failures.push(`${where}: asked for the other cut too: ${asked.find((u) => u !== first)}`);
  if (away.length) failures.push(`${where}: after play, asked another site: ${away.slice(0, 3).join(', ')}`);
  // A refused eval is the policy doing its job: on signed-in pages a library (zod) tries one to see
  // whether it may, and carries on without. Anything else refused would be the film's.
  const csp = (await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).filter((v) => !/^script-src\S* eval$/.test(v));
  if (csp.length) failures.push(`${where}: Content-Security-Policy refused ${csp.join(', ')}`);
  if (!now.focused) failures.push(`${where}: the keyboard is not on the film after play`);
  if (!now.controls) failures.push(`${where}: the film has no controls after play`);
  if (film.captions && now.tracks !== 1) failures.push(`${where}: the film has ${now.tracks} caption tracks, expected 1`);
  if ((await play.count()) || (await poster.count())) failures.push(`${where}: the play button is still there beside the film`);
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(`${where}: scrolls sideways once the film plays`);

  if (deep) {
    // The speed button.
    const speed = fig.locator('button[data-speed]');
    const sbox = await speed.boundingBox();
    if (!sbox || sbox.height < 44 || sbox.width < 44) failures.push(`${where}: the speed button is ${Math.round(sbox?.width ?? 0)}x${Math.round(sbox?.height ?? 0)}, under 44px`);
    await speed.click();
    if ((await playerState(page)).rate !== 1.25 || !(await speed.getAttribute('aria-label'))?.includes('1.25')) failures.push(`${where}: the speed button did not move the film to 1.25×`);

    // Turn the phone: the other cut, the same moment, still running, still at the chosen speed. Then back.
    if (tall && upright) {
      for (const [turned, file, shape] of [[true, wide, 16 / 9], [false, tall, 9 / 16]] as const) {
        const was = (await playerState(page)).at;
        await page.setViewportSize(turned ? { width: SCREEN[390], height: 390 } : { width: 390, height: SCREEN[390] });
        const how = turned ? 'on its side' : 'upright again';
        if (!(await holds(page, file))) { failures.push(`${where}: ${how}, the player still holds ${(await playerState(page)).file}`); break; }
        if (!(await running(page, was - 0.5))) failures.push(`${where}: ${how}, the film stopped or went back to the start (was at ${was.toFixed(1)}s, now ${(await playerState(page)).at.toFixed(1)}s)`);
        const s = await playerState(page);
        if (s.at > was + 4) failures.push(`${where}: ${how}, the film jumped from ${was.toFixed(1)}s to ${s.at.toFixed(1)}s`);
        if (s.rate !== 1.25) failures.push(`${where}: ${how}, the speed went back to ${s.rate}×`);
        const f = await frame(page);
        if (Math.abs(f.ratio - shape) > 0.02) failures.push(`${where}: ${how}, the frame is ${f.ratio.toFixed(2)} wide for each 1 tall`);
        if (f.height > (turned ? 390 : SCREEN[390])) failures.push(`${where}: ${how}, the frame is ${Math.round(f.height)}px tall, more than the screen`);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(`${where}: ${how}, the page scrolls sideways`);
      }
    }

    // Leave and come back: it picks up where it stopped (kept under the wide file, for both cuts).
    await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 9; });
    const key = resumeStorageKey(film.src);
    const kept = await page.waitForFunction((k) => Number(localStorage.getItem(k)) >= 8, key, { timeout: 6_000 }).then(() => true, () => false);
    if (!kept) failures.push(`${where}: the place in the film was not kept (${key})`);
    await page.reload({ waitUntil: 'networkidle' });
    await press();
    if (!(await running(page, 8))) failures.push(`${where}: after coming back the film did not pick up where it stopped (at ${(await playerState(page)).at.toFixed(1)}s)`);
    if ((await fig.locator('[data-resumed]').count()) !== 1) failures.push(`${where}: nothing says the film picked up where it stopped`);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) failures.push(`${where}: the "picked up" note makes the page scroll sideways`);

    // A file that does not arrive says so, and "Try again" plays it.
    missing = true;
    await page.reload({ waitUntil: 'networkidle' });
    await press();
    const sorry = fig.locator('[data-film-failed]');
    if (!(await sorry.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true, () => false))) failures.push(`${where}: a film that does not arrive says nothing`);
    else {
      if ((await sorry.getAttribute('role')) !== 'alert' || !(await sorry.innerText()).trim()) failures.push(`${where}: the "didn't load" note is not announced`);
      missing = false;
      await sorry.locator('button').click();
      if (!(await running(page))) failures.push(`${where}: "Try again" did not play the film`);
      if (await sorry.count()) failures.push(`${where}: the "didn't load" note stays once the film plays`);
    }
  }
  await ctx.close();
}

const all = films();
if (!all.length) {
  console.log('check:video OK: no lesson has a film yet, so there is nothing to open');
  process.exit(0);
}
await Promise.all(all.map(filesAreThere));
const skipped = all.filter((f) => NEEDS_GROUP(f.route));
const todo = all.filter((f) => !NEEDS_GROUP(f.route));
// The player's own behaviour is the same on every lesson: walk all of it once, on a film with a tall cut if there is one.
const thorough = todo.find((f) => f.tall) ?? todo[0];
const browser = await chromium.launch();
const state = todo.some((f) => !OPEN.has(f.route)) ? await signUp(browser) : undefined;
const jobs = todo.flatMap((film) => ([390, 1280] as const).map((width) => () => one(browser, film, width, film === thorough, OPEN.has(film.route) ? undefined : state)));
// Four pages at a time: a course of films stays a few minutes, not a quarter of an hour.
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job(); }));
await browser.close();
if (failures.length) { console.error(`check:video failed:\n  ${[...new Set(failures)].join('\n  ')}`); process.exit(1); }
console.log(`check:video OK: ${todo.length} film${todo.length === 1 ? '' : 's'} (${todo.map((f) => `${f.lang}${f.route}${f.tall ? ' wide+tall' : ''}`).join(', ')}), 390 and 1280, light and dark; speed, turning the phone, picking up and a missing file on ${thorough ? `${thorough.lang}${thorough.route}` : 'none'}${skipped.length ? `; not opened, they need a group: ${skipped.map((f) => f.route).join(', ')}` : ''}`);
