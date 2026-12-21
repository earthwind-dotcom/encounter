/**
 * Scroll smoothness, measured: scrolls the cinematic home page the way a thumb or a trackpad does and reports
 * what each frame cost and how many frames were late. Not a pass/fail check; it prints numbers to compare
 * before and after a change to the motion (src/components/cinema).
 *
 *   npm run build && PGLITE_DIR="$PWD/.data/measure-$(date +%s)" npx next start -p 4671 &
 *   npm run measure:scroll -- --out /tmp/scroll-before        (BASE defaults to http://localhost:4671)
 *
 * Chromium, with the CPU slowed four times (a laptop hides nearly every problem a phone has):
 *   - a trace of one steady scroll down the whole page, phone (390x844, touch) and desktop (1440x900, wheel):
 *     main-thread work per frame (script, style and how many elements it restyled, layout, paint), raster work,
 *     long tasks, and how the compositor's frames ended (shown whole, shown with the main thread's part missing,
 *     dropped);
 *   - Chromium's own decision for every animation, read from a second trace that starts before the page loads
 *     (the decision is recorded when an animation starts): put on the compositor, or refused and why;
 *   - on the phone, hard and ordinary flicks: how far each carried and where in which scene it came to rest.
 * WebKit (Playwright's build is desktop Safari's engine, not iOS): frame gaps seen by the page during a scroll.
 * Screenshots at fixed points of each scene (--shots) so the look can be compared as well as the numbers.
 * --parity checks the choreography itself: at fixed scroll positions, is each layer where the original
 * formulas (written out below, in PROBES) say it should be? In Chromium, WebKit and Firefox, and once more in
 * Chromium with scroll-driven animations switched off, which is the script fallback older browsers get.
 *
 * Chromium draws with the real GPU here, as every phone and laptop does (--software switches to Chromium's
 * software renderer, the headless default, where compositing many layers is far slower than on any device).
 * The steady scroll and the screenshots switch the phone's scroll snapping off (a steady scroll never lets go,
 * so there is nothing to snap); the flicks leave the page exactly as it ships.
 */
import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const arg = (name: string, fallback = '') => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? fallback : fallback; };
const has = (name: string) => process.argv.includes(`--${name}`);
const BASE = process.env.BASE ?? 'http://localhost:4671';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`measure:scroll runs against a local server only, not ${BASE}`);
const OUT = arg('out', '.data/scroll-measure');
const PATH = arg('path', '/');
const THROTTLE = Number(arg('throttle', '4'));
const SPEED = Number(arg('speed', '900')); // px per second: an unhurried read-as-you-go scroll
mkdirSync(OUT, { recursive: true });
const GPU = has('software') ? [] : [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist'];
const launch = () => chromium.launch({ args: GPU });
const renderer = async (browser: Browser) => { const s = await browser.newBrowserCDPSession(); const info = (await s.send('SystemInfo.getInfo')) as { gpu: { auxAttributes?: { glRenderer?: string }; featureStatus?: { gpu_compositing?: string } } }; return `${info.gpu.auxAttributes?.glRenderer ?? 'unknown'} (compositing ${info.gpu.featureStatus?.gpu_compositing ?? '?'})`; };

const PROFILES = [
  { name: 'phone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, source: 'touch' as const },
  { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, hasTouch: false, isMobile: false, source: 'mouse' as const },
];

/** Where each scene sits and how far its pinned stretch runs, read from the page as it is laid out now. */
const scenes = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => {
  const stage = el.querySelector<HTMLElement>(':scope > .cin-stage') ?? (el.firstElementChild as HTMLElement);
  const top = el.getBoundingClientRect().top + scrollY;
  const h = stage.offsetHeight;
  const pinned = getComputedStyle(stage).position === 'sticky' && el.offsetHeight > h * 1.2;
  const span = pinned ? el.offsetHeight - h - ('under' in el.dataset ? h : 0) : 0;
  return { name: el.className.replace(/cin-scene\s*/, '').split(' ')[0], top: Math.round(top), height: el.offsetHeight, stage: h, span: Math.round(span), pinned };
}));

/** Scroll freely: no snapping. Returns a function that puts the page back as it ships. */
const unsnap = async (page: Page) => { const tag = await page.addStyleTag({ content: 'html { scroll-snap-type: none !important; }' }); return () => tag.evaluate((n) => (n as HTMLElement).remove()); };

type Ev = { name: string; cat: string; ph: string; ts: number; dur?: number; pid: number; tid: number; args?: Record<string, unknown>; id?: string; id2?: { local?: string; global?: string } };

function summarize(events: Ev[], from: number, to: number, pid: number) {
  const threads = new Map<string, string>();
  for (const e of events) if (e.name === 'thread_name' && e.ph === 'M') threads.set(`${e.pid}:${e.tid}`, String((e.args as { name?: string })?.name));
  const mainTid = [...threads].find(([k, v]) => k.startsWith(`${pid}:`) && v === 'CrRendererMain')?.[0].split(':')[1];
  const inWin = (e: Ev) => e.ts >= from && e.ts <= to;
  const main = events.filter((e) => e.pid === pid && String(e.tid) === mainTid && e.ph === 'X' && inWin(e));
  const sum = (names: string[]) => main.filter((e) => names.includes(e.name)).reduce((a, e) => a + (e.dur ?? 0), 0) / 1000;
  const style = main.filter((e) => e.name === 'UpdateLayoutTree' || e.name === 'RecalculateStyles' || e.name === 'RecalcStyle');
  const layouts = main.filter((e) => e.name === 'Layout');
  // Script time without the style and layout it forced (those are counted under their own names).
  const calls = main.filter((e) => e.name === 'FunctionCall' || e.name === 'EvaluateScript' || e.name === 'v8.callFunction');
  const top = calls.filter((c) => !calls.some((o) => o !== c && o.ts <= c.ts && o.ts + (o.dur ?? 0) >= c.ts + (c.dur ?? 0)));
  const inside = (c: Ev, list: Ev[]) => list.filter((e) => e.ts >= c.ts && e.ts + (e.dur ?? 0) <= c.ts + (c.dur ?? 0)).reduce((a, e) => a + (e.dur ?? 0), 0);
  const forced = top.reduce((a, c) => a + inside(c, style) + inside(c, layouts), 0) / 1000;
  const script = top.reduce((a, c) => a + (c.dur ?? 0), 0) / 1000 - forced;
  const tasks = main.filter((e) => e.name === 'RunTask');
  const mainFrames = main.filter((e) => e.name === 'BeginMainThreadFrame' || e.name === 'BeginMainFrame').length || events.filter((e) => e.pid === pid && e.name === 'BeginMainThreadFrame' && inWin(e)).length;
  const restyled = style.reduce((a, e) => a + Number((e.args as { elementCount?: number })?.elementCount ?? 0), 0);
  const raster = events.filter((e) => e.pid === pid && e.ph === 'X' && inWin(e) && (e.name === 'RasterTask' || e.name === 'ImageDecodeTask'));
  // How the compositor's frames ended. "Partial" means the frame went out but the main thread's update was not in it:
  // anything the main thread animates stood still for that frame while the page kept scrolling.
  const frames = { whole: 0, partial: 0, dropped: 0, idle: 0 };
  for (const e of events) {
    if (e.name !== 'PipelineReporter' || e.pid !== pid || !inWin(e)) continue;
    const r = (e.args as { frame_reporter?: { state?: string; affects_smoothness?: boolean } })?.frame_reporter;
    if (!r?.state) continue;
    if (r.state === 'STATE_NO_UPDATE_DESIRED') frames.idle++;
    else if (r.state === 'STATE_PRESENTED_ALL') frames.whole++;
    else if (r.state === 'STATE_PRESENTED_PARTIAL') frames.partial++;
    else if (r.state === 'STATE_DROPPED') frames.dropped++;
  }
  const per = (ms: number) => (mainFrames ? +(ms / mainFrames).toFixed(2) : 0);
  const seconds = (to - from) / 1e6;
  return {
    seconds: +seconds.toFixed(2),
    mainFrames,
    mainFramesPerSecond: +(mainFrames / seconds).toFixed(1),
    perMainFrameMs: { script: per(script), style: per(sum(['UpdateLayoutTree', 'RecalculateStyles', 'RecalcStyle'])), layout: per(sum(['Layout'])), prePaint: per(sum(['PrePaint', 'UpdateLayerTree'])), paint: per(sum(['Paint'])), layerize: per(sum(['Layerize'])), commit: per(sum(['Commit'])) },
    totalMs: { script: +script.toFixed(0), style: +sum(['UpdateLayoutTree', 'RecalculateStyles', 'RecalcStyle']).toFixed(0), layout: +sum(['Layout']).toFixed(0), prePaint: +sum(['PrePaint', 'UpdateLayerTree']).toFixed(0), paint: +sum(['Paint']).toFixed(0), layerize: +sum(['Layerize']).toFixed(0), commit: +sum(['Commit']).toFixed(0), raster: +(raster.reduce((a, e) => a + (e.dur ?? 0), 0) / 1000).toFixed(0) },
    mainThreadBusyPct: +((tasks.reduce((a, e) => a + (e.dur ?? 0), 0) / 1000 / (seconds * 1000)) * 100).toFixed(1),
    elementsRestyledPerMainFrame: mainFrames ? Math.round(restyled / mainFrames) : 0,
    styleRecalcs: style.length,
    forcedStyleLayoutInScriptMs: +forced.toFixed(0),
    longTasksOver50ms: tasks.filter((e) => (e.dur ?? 0) > 50000).length,
    longestTaskMs: +(Math.max(0, ...tasks.map((e) => e.dur ?? 0)) / 1000).toFixed(1),
    rasterTasks: raster.length,
    compositorFrames: frames,
    lateOrDroppedPct: frames.whole + frames.partial + frames.dropped ? +(((frames.partial + frames.dropped) / (frames.whole + frames.partial + frames.dropped)) * 100).toFixed(1) : 0,
  };
}

/** Chromium's reasons for keeping an animation on the main thread (CompositorAnimations::FailureReason). */
const REFUSALS: Record<number, string> = {
  1: 'accelerated animations are off', 2: 'held back by DevTools', 4: 'not a valid animation', 8: 'timing the compositor cannot do', 16: 'composite mode other than replace',
  32: 'its element cannot be composited', 64: 'another animation on the same element moves the same property', 128: 'CSS offset path', 512: 'not a CSS property',
  1024: 'a transform this element cannot have accelerated', 4096: 'a filter that may move pixels', 8192: 'a property the compositor cannot animate', 32768: 'keyframes of mixed kinds',
  65536: 'its scroller is not composited', 131072: 'nothing of it was drawn yet', 262144: 'an !important property', 524288: 'an SVG transform',
};
const NOT_DRAWN = 131072;

/**
 * Every animation and transition in a trace that began before the page loaded, by name, with Chromium's
 * decision. Chromium records a refusal (compositeFailed) and nothing when it accepts, so "accepted" here means
 * started with no refusal on record. "Nothing of it was drawn yet" is not a lasting refusal: Chromium asks
 * again when the element is painted, so those are counted as waiting, apart from the refused.
 */
function verdicts(events: Ev[]) {
  const seen = new Map<string, { name: string; codes: number; props: Set<string> }>();
  for (const e of events) {
    if (e.name !== 'Animation') continue;
    // The ids are counted per process, and a trace can hold more than one.
    const id = `${e.pid}:${e.id2?.local ?? e.id2?.global ?? e.id ?? ''}`;
    const d = (e.args as { data?: { name?: string; displayName?: string; compositeFailed?: number; unsupportedProperties?: string[] } })?.data ?? {};
    const a = seen.get(id) ?? { name: '', codes: 0, props: new Set<string>() };
    if (d.displayName || d.name) a.name = String(d.displayName || d.name);
    if (typeof d.compositeFailed === 'number') a.codes |= d.compositeFailed;
    d.unsupportedProperties?.forEach((u) => a.props.add(u));
    seen.set(id, a);
  }
  const by = new Map<string, { name: string; scrollDriven: boolean; count: number; accepted: number; waiting: number; refused: number; why: Set<string> }>();
  for (const a of seen.values()) {
    if (!a.name) continue; // a transition that began before the trace did
    const g = by.get(a.name) ?? { name: a.name, scrollDriven: /^c[sexvg]-/.test(a.name), count: 0, accepted: 0, waiting: 0, refused: 0, why: new Set<string>() };
    g.count++;
    const lasting = a.codes & ~NOT_DRAWN;
    if (!a.codes) g.accepted++;
    else if (!lasting) g.waiting++;
    else { g.refused++; for (const [bit, text] of Object.entries(REFUSALS)) if (lasting & Number(bit)) g.why.add(Number(bit) === 8192 && a.props.size ? `${text} (${[...a.props].join(', ')})` : text); }
    by.set(a.name, g);
  }
  return [...by.values()].map((g) => ({ ...g, why: [...g.why].join('; ') })).sort((x, y) => Number(y.scrollDriven) - Number(x.scrollDriven) || y.refused - x.refused || x.name.localeCompare(y.name));
}

/** Load the page with the trace already running, scroll it once from top to bottom, and read the decisions. */
async function decided(browser: Browser, p: (typeof PROFILES)[number]) {
  const ctx = await browser.newContext({ viewport: p.viewport, deviceScaleFactor: p.deviceScaleFactor, hasTouch: p.hasTouch, isMobile: p.isMobile, locale: 'en-US' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await browser.startTracing(page, { categories: ['blink.animations', 'devtools.timeline'] });
  await page.goto(BASE + PATH, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await unsnap(page);
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const step = Math.round(p.viewport.height * 0.8);
  await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(p.viewport.width / 2), y: Math.round(p.viewport.height * 0.7), yDistance: -step, speed: 2400, gestureSourceType: p.source, repeatCount: Math.ceil(total / step), repeatDelayMs: 0, preventFling: true } as never);
  await page.waitForTimeout(400);
  const buf = await browser.stopTracing();
  await ctx.close();
  return verdicts((JSON.parse(buf.toString()).traceEvents ?? []) as Ev[]);
}

async function traced(browser: Browser, page: Page, run: () => Promise<void>) {
  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'blink.animations', 'benchmark', 'rail', 'cc', 'toplevel', 'loading'] });
  const t0 = await page.evaluate(() => performance.timeOrigin + performance.now());
  await run();
  const t1 = await page.evaluate(() => performance.timeOrigin + performance.now());
  const buf = await browser.stopTracing();
  const events = (JSON.parse(buf.toString()).traceEvents ?? JSON.parse(buf.toString())) as Ev[];
  return { events, wall: (t1 - t0) / 1000 };
}

async function chromiumRun() {
  const browser = await launch();
  const result: Record<string, unknown> = { drawnBy: await renderer(browser) };
  for (const p of PROFILES) {
    const ctx = await browser.newContext({ viewport: p.viewport, deviceScaleFactor: p.deviceScaleFactor, hasTouch: p.hasTouch, isMobile: p.isMobile, locale: 'en-US' });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await page.goto(BASE + PATH, { waitUntil: 'load' });
    await page.waitForTimeout(2500); // entrance animations, fonts, first images
    const map = await scenes(page);
    const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const resnap = await unsnap(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });

    // 1. One steady scroll down the whole page.
    const step = Math.round(p.viewport.height * 0.8);
    const pid = await (async () => { const { events } = await traced(browser, page, async () => { await page.waitForTimeout(50); }); const m = events.find((e) => e.name === 'thread_name' && (e.args as { name?: string })?.name === 'CrRendererMain' && events.some((x) => x.pid === e.pid && x.name === 'RunTask')); return m?.pid ?? 0; })();
    const { events } = await traced(browser, page, async () => {
      await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(p.viewport.width / 2), y: Math.round(p.viewport.height * 0.7), yDistance: -step, speed: SPEED, gestureSourceType: p.source, repeatCount: Math.ceil(total / step), repeatDelayMs: 0, preventFling: true } as never);
      await page.waitForTimeout(400);
    });
    const marks = events.filter((e) => e.pid === pid && (e.name === 'BeginMainThreadFrame' || e.name === 'RunTask'));
    const from = Math.min(...marks.map((e) => e.ts)), to = Math.max(...marks.map((e) => e.ts + (e.dur ?? 0)));
    const steady = summarize(events, from, to, pid);
    const reached = await page.evaluate(() => Math.round(scrollY));
    writeFileSync(`${OUT}/${p.name}-trace.json`, JSON.stringify({ traceEvents: events }));

    // 2. Phone only: flicks, with the page as it ships. How far does one carry, and where does it come to rest?
    let flick: unknown;
    if (p.source === 'touch') {
      await resnap();
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      const vh = p.viewport.height;
      /** Which scene a scroll position is in and how far through its story (1 = its last pinned frame; more is the hand-off). */
      const where = (y: number) => { const s = map.findLast((k) => k.pinned && y >= k.top - 2); return !s || y > s.top + s.height - s.stage + 2 ? 'between scenes' : `${s.name} ${(Math.max(0, y - s.top) / s.span).toFixed(2)}`; };
      const rest = async () => { let last = -1, still = 0; for (let i = 0; i < 80 && still < 5; i++) { await page.waitForTimeout(100); const y = await page.evaluate(() => Math.round(scrollY)); still = y === last ? still + 1 : 0; last = y; } return last; };
      const fling = async (finger: number, speed: number) => { const y0 = await page.evaluate(() => Math.round(scrollY)); await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 760, yDistance: -finger, speed, gestureSourceType: 'touch', preventFling: false } as never); const y1 = await rest(); return { from: where(y0), to: where(y1), carriedPx: y1 - y0, carriedScreens: +((y1 - y0) / vh).toFixed(2) }; };
      const jump = async (y: number) => { await page.evaluate((top) => scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y); await page.waitForTimeout(900); };
      const single: unknown[] = [];
      for (const [label, y] of [['from the top', 0], ['from the start of scene 2', map[1]?.top ?? 0]] as const) {
        for (const [kind, finger, speed] of [['hard flick (520px of thumb at 9000px/s)', 520, 9000], ['ordinary flick (250px at 5000px/s)', 250, 5000]] as const) { await jump(y); single.push({ label, kind, ...(await fling(finger, speed)) }); }
      }
      // One ordinary flick after another from the top: the list of places the page comes to rest.
      await jump(0);
      const walk: string[] = [where(0)];
      for (let i = 0; i < 40; i++) { const f = await fling(250, 5000); if (f.carriedPx < 2) break; walk.push(`${f.to} (+${f.carriedScreens})`); }
      // Does a paper section still scroll freely? A slow drag of a third of a screen from inside the first one.
      const paper = await page.evaluate(() => { const el = document.querySelector<HTMLElement>('.cin-paper'); return el ? Math.round(el.getBoundingClientRect().top + scrollY) : 0; });
      await jump(paper + vh * 1.2);
      const y0 = await page.evaluate(() => Math.round(scrollY));
      await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 700, yDistance: -280, speed: 500, gestureSourceType: 'touch', preventFling: true } as never);
      const y1 = await rest();
      flick = { single, walkOfOrdinaryFlicks: walk, flicksToReachTheEnd: walk.length - 1, slowDragInsidePaper: { askedPx: 280, movedPx: y1 - y0, restedWhereTheThumbLeftIt: Math.abs(y1 - y0 - 280) < 40, startedPx: y0, askedStartPx: Math.round(paper + vh * 1.2) } };
    }
    result[p.name] = { scrollHeightPx: total, reachedPx: reached, scenes: map, steadyScroll: steady, flick };
    await ctx.close();
    (result[p.name] as { animations?: unknown }).animations = await decided(browser, p);
  }
  await browser.close();
  return result;
}

/** WebKit has no trace to read, so the page itself times its frames while the wheel turns. */
async function webkitRun() {
  let browser: Browser;
  try { browser = await webkit.launch(); } catch (e) { return { skipped: String(e).split('\n')[0] }; }
  const out: Record<string, unknown> = {};
  for (const p of PROFILES) {
    const ctx = await browser.newContext({ viewport: p.viewport, deviceScaleFactor: 2, hasTouch: p.hasTouch, isMobile: p.isMobile, locale: 'en-US' });
    const page = await ctx.newPage();
    await page.goto(BASE + PATH, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await unsnap(page);
    await page.evaluate(() => {
      const w = window as unknown as { __gaps: number[]; __on: boolean };
      w.__gaps = []; w.__on = true;
      let last = performance.now();
      const tick = (t: number) => { w.__gaps.push(t - last); last = t; if (w.__on) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    const t0 = Date.now();
    if (p.isMobile) {
      // Playwright's mobile WebKit takes no wheel input: the page scrolls itself, one step a frame, at the same speed.
      await page.evaluate(({ total, speed }) => new Promise<void>((done) => {
        let last = performance.now();
        const go = (t: number) => { scrollBy(0, ((t - last) / 1000) * speed); last = t; if (scrollY < total - 2) requestAnimationFrame(go); else done(); };
        requestAnimationFrame(go);
      }), { total, speed: SPEED });
    } else {
      await page.mouse.move(p.viewport.width / 2, p.viewport.height / 2);
      for (let y = 0; y < total; y += 30) { await page.mouse.wheel(0, 30); await page.waitForTimeout(8); }
    }
    const seconds = (Date.now() - t0) / 1000;
    const gaps = await page.evaluate(() => { const w = window as unknown as { __gaps: number[]; __on: boolean }; w.__on = false; return w.__gaps.slice(2); });
    const sorted = [...gaps].sort((a, b) => a - b);
    out[p.name] = { engine: `WebKit ${browser.version()} (desktop build)`, seconds: +seconds.toFixed(1), frames: gaps.length, medianGapMs: +(sorted[Math.floor(sorted.length / 2)] ?? 0).toFixed(1), p95GapMs: +(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1), worstGapMs: +(sorted.at(-1) ?? 0).toFixed(1), gapsOver25ms: gaps.filter((g) => g > 25).length, gapsOver50ms: gaps.filter((g) => g > 50).length, supportsScrollTimeline: await page.evaluate(() => CSS.supports('animation-timeline: view()')), reached: await page.evaluate(() => Math.round(scrollY)) };
    await ctx.close();
  }
  await browser.close();
  return out;
}

/** Screenshots at fixed points of each scene, after the motion has settled. */
async function shots() {
  const browser = await launch();
  const POINTS = [0, 0.2, 0.3, 0.46, 0.63, 0.75, 0.9, 1];
  for (const p of PROFILES) {
    const ctx = await browser.newContext({ viewport: p.viewport, deviceScaleFactor: 2, hasTouch: p.hasTouch, isMobile: p.isMobile, locale: 'en-US' });
    const page = await ctx.newPage();
    await page.goto(BASE + PATH, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const map = await scenes(page);
    await unsnap(page);
    const list: { file: string; scene: string; point: string; askedY: number; restedY: number }[] = [];
    const snap = async (file: string, scene: string, point: string, y: number) => {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y);
      await page.waitForTimeout(1500);
      const restedY = await page.evaluate(() => Math.round(scrollY));
      await page.screenshot({ path: `${OUT}/${file}` });
      list.push({ file, scene, point, askedY: Math.round(y), restedY });
    };
    for (const [i, s] of map.entries()) {
      if (s.pinned) {
        // The arrival (the scene half way up the screen), the pinned stretch, and the hand-off to the next scene.
        if (i > 0) await snap(`${p.name}-${i + 1}-${s.name}-arriving.png`, s.name, 'arriving', s.top - s.stage * 0.5);
        for (const f of POINTS) await snap(`${p.name}-${i + 1}-${s.name}-p${String(Math.round(f * 100)).padStart(3, '0')}.png`, s.name, `p=${f}`, s.top + f * s.span);
        if (s.height - s.stage - s.span > 10) await snap(`${p.name}-${i + 1}-${s.name}-handoff.png`, s.name, 'hand-off', s.top + s.span + s.stage * 0.5);
      } else {
        for (const f of [0.15, 0.5, 0.85]) await snap(`${p.name}-${i + 1}-${s.name}-f${String(Math.round(f * 100)).padStart(3, '0')}.png`, s.name, `through=${f}`, s.top - s.stage * 0.85 + f * (s.height + s.stage * 0.85));
      }
    }
    const papers = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.cin-paper')].map((el) => Math.round(el.getBoundingClientRect().top + scrollY)));
    for (const [i, top] of papers.entries()) await snap(`${p.name}-paper-${i + 1}.png`, 'paper', 'top', top - p.viewport.height * 0.3);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    writeFileSync(`${OUT}/${p.name}-shots.json`, JSON.stringify({ sidewaysOverflowPx: wide, shots: list }, null, 1));
    console.log(`${p.name}: ${list.length} screenshots, sideways overflow ${wide}px`);
    await ctx.close();
  }
  await browser.close();
}

/**
 * The choreography, written out as the original script and stylesheet computed it (clamp, the two easings,
 * and the constants), so a change of engine can be checked against it: scroll to a point, read where a layer
 * is, compare. `at` is a point in a scene: p (its pinned story, 0 to 1), arrive (the screen before it docks),
 * handoff (its last screen, under the next scene), flow (an unpinned scene's way across the screen) or page.
 * `of` scales the wanted value by a size read from the page.
 */
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
type Probe = { scene: string; at: ['p' | 'arrive' | 'handoff' | 'flow' | 'page', number]; sel: string; pseudo?: string; read: 'opacity' | 'sx' | 'sy' | 'tx' | 'ty' | 'lift'; want: number; of?: string; tol?: number; only?: 'phone' | 'desktop' };
const doorE = (p: number) => { const seg = clamp((p - 0.06) / 0.88) * 3, k = Math.min(3, Math.floor(seg)); return k + (k === 3 ? 0 : easeInOut(clamp((seg - k - 0.22) / 0.56))); };
const sunT = (p: number) => clamp((p - 0.06) / 0.86);
const PROBES: Probe[] = [
  // 1. Before dawn to sunrise
  { scene: 'cin-hero', at: ['p', 0.1], sel: '.cin-title', read: 'opacity', want: clamp(1 - (0.1 - 0.08) * 12) },
  { scene: 'cin-hero', at: ['p', 0.1], sel: '.cin-title', read: 'ty', want: -0.1 * 0.42, of: 'vh' },
  { scene: 'cin-hero', at: ['p', 0.1], sel: '.cin-hint', read: 'opacity', want: clamp(1 - 0.1 * 16) },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-night', read: 'opacity', want: clamp(1.04 - 0.3 * 1.5, 0, 0.97) },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-rocks-night', read: 'opacity', want: clamp(1 - 0.3 * 1.2, 0, 0.92) },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-stars', read: 'opacity', want: clamp(1 - 0.3 * 2.1) },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-glow', read: 'opacity', want: clamp(0.22 + 0.3 * 1.5, 0.22, 1) },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-glow', read: 'sx', want: 0.7 + 0.3 * 0.5 },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-plate', read: 'sx', want: 1.1 - 0.3 * 0.1 },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-rocks', read: 'sx', want: 1.02 + 0.3 * 0.1 },
  { scene: 'cin-hero', at: ['p', 0.3], sel: '.cin-burst', read: 'opacity', want: 0 },
  { scene: 'cin-hero', at: ['p', 0.39], sel: '.cin-beat:nth-child(2) > span:last-child .cin-bw', read: 'opacity', want: 0 },
  { scene: 'cin-hero', at: ['p', 0.44], sel: '.cin-beat:nth-child(2) > span:last-child .cin-bw', read: 'opacity', want: 1 },
  { scene: 'cin-hero', at: ['p', 0.55], sel: '.cin-beat:nth-child(2)', read: 'opacity', want: 1 - easeInOut((0.55 - 0.53) / 0.04), tol: 0.04 }, // a steep stretch: one pixel of scroll is 0.03 here
  { scene: 'cin-hero', at: ['p', 0.9], sel: '.cin-risen', read: 'opacity', want: clamp((0.9 - 0.78) * 5.5) },
  { scene: 'cin-hero', at: ['p', 0.9], sel: '.cin-bloom', read: 'opacity', want: clamp((0.9 - 0.72) * 4) },
  { scene: 'cin-hero', at: ['p', 0.9], sel: '.cin-bloom', read: 'sx', want: 0.4 + 0.9 * 0.7 },
  { scene: 'cin-hero', at: ['p', 0.9], sel: '.cin-glow', read: 'opacity', want: 1 - clamp((0.9 - 0.74) * 4, 0, 0.85) },
  { scene: 'cin-hero', at: ['p', 0.9], sel: '.cin-credit-hero', read: 'opacity', want: clamp((0.9 - 0.84) * 8) },
  { scene: 'cin-hero', at: ['handoff', 0.5], sel: ':scope > .cin-stage', pseudo: '::after', read: 'opacity', want: 0.5 * 0.62 },
  { scene: 'cin-hero', at: ['handoff', 0.5], sel: '.cin-lift', read: 'lift', want: -0.5 * 0.13, of: 'stage' },
  // 2. Four ways in
  { scene: 'cin-doors', at: ['arrive', 0.5], sel: '.cin-open', read: 'sx', want: 1 / 1.08 },
  { scene: 'cin-doors', at: ['p', 0], sel: '.cin-open', read: 'sx', want: 1 },
  { scene: 'cin-doors', at: ['p', 0.2], sel: '.cin-door:nth-child(1)', read: 'tx', want: -doorE(0.2), of: 'self-w', tol: 0.03 },
  { scene: 'cin-doors', at: ['p', 0.2], sel: '.cin-door:nth-child(2)', read: 'tx', want: 1 - doorE(0.2), of: 'self-w', tol: 0.03 },
  { scene: 'cin-doors', at: ['p', 0.2], sel: '.cin-dots i:nth-child(2)', pseudo: '::after', read: 'sx', want: doorE(0.2), tol: 0.03 },
  { scene: 'cin-doors', at: ['p', 0.2], sel: '.cin-door:nth-child(1) .cin-door-in', read: 'opacity', want: clamp(1 - doorE(0.2) * 1.5), tol: 0.03 },
  { scene: 'cin-doors', at: ['p', 0.2], sel: '.cin-door:nth-child(1) .cin-door-media', read: 'sx', want: 1.02 + doorE(0.2) * 0.08, tol: 0.01 },
  { scene: 'cin-doors', at: ['p', 0.5], sel: '.cin-door:nth-child(2)', read: 'tx', want: 1 - doorE(0.5), of: 'self-w', tol: 0.03 },
  { scene: 'cin-doors', at: ['p', 0.5], sel: '.cin-door:nth-child(3)', read: 'tx', want: 2 - doorE(0.5), of: 'self-w', tol: 0.03 },
  { scene: 'cin-doors', at: ['p', 0.98], sel: '.cin-door:nth-child(4)', read: 'tx', want: 0, of: 'self-w' },
  // 3. A hard question, answered (pinned on wide screens, flowing on a phone)
  { scene: 'cin-answer', at: ['p', 0.5], sel: '.cin-claim', read: 'opacity', want: easeOut((0.5 - 0.44) / 0.12), only: 'desktop' },
  { scene: 'cin-answer', at: ['p', 0.5], sel: '.cin-claim', read: 'ty', want: (1 - easeOut(0.5)) * 60, only: 'desktop', tol: 0.6 },
  { scene: 'cin-answer', at: ['flow', 0.5], sel: '.cin-claim', read: 'opacity', want: easeOut((0.5 - 0.44) / 0.12), only: 'phone', tol: 0.04 },
  { scene: 'cin-answer', at: ['flow', 0.9], sel: '.cin-lit span:last-child', read: 'opacity', want: 1, only: 'phone' },
  // 4. The course
  { scene: 'cin-course', at: ['arrive', 0.575], sel: '.cin-open', read: 'sx', want: (1 - 0.18 * 0.5) / 1.08, only: 'desktop' },
  { scene: 'cin-course', at: ['arrive', 0.575], sel: '.cin-open', read: 'sx', want: (1 - 0.08 * 0.5) / 1.08, only: 'phone' },
  { scene: 'cin-course', at: ['arrive', 0.575], sel: '.cin-open', read: 'sy', want: (1 - 0.07 * 0.5) / 1.04 },
  { scene: 'cin-course', at: ['p', 0.5], sel: '.cin-boat', read: 'sx', want: 1.16 - 0.5 * 0.14 },
  { scene: 'cin-course', at: ['p', 0.5], sel: '.cin-sun-x', read: 'tx', want: sunT(0.5), of: 'self-w' },
  { scene: 'cin-course', at: ['p', 0.5], sel: '.cin-sun-y', read: 'ty', want: (1 - sunT(0.5)) ** 2, of: 'self-h', tol: 0.01 },
  { scene: 'cin-course', at: ['p', 0.5], sel: '.cin-path-lit', read: 'tx', want: -(1 - sunT(0.5)), of: 'self-w' },
  { scene: 'cin-course', at: ['p', 0.06 + 0.86 / 12], sel: '.cin-course-in', read: 'ty', want: 0.5, of: 'settle', only: 'phone' },
  // 5. The codex
  { scene: 'cin-codex', at: ['arrive', 0.8], sel: '.cin-open', read: 'sx', want: (1 + 0.08 * 0.5) / 1.08 },
  { scene: 'cin-codex', at: ['p', 0.1], sel: '.cin-codex-frame', read: 'sx', want: (1 - 0.32 * 0.5) / 1.1 },
  { scene: 'cin-codex', at: ['p', 0.1], sel: '.cin-codex-shade', read: 'opacity', want: 0.5 },
  { scene: 'cin-codex', at: ['p', 0.1], sel: '.cin-codex-frame img', read: 'sx', want: 1.02 + 0.1 * 0.34 },
  { scene: 'cin-codex', at: ['p', 0.5], sel: '.cin-steps li', read: 'opacity', want: easeOut((0.5 - 0.46) / 0.12) },
  { scene: 'cin-codex', at: ['p', 0.5], sel: '.cin-steps li', read: 'ty', want: (1 - easeOut((0.5 - 0.46) / 0.12)) * 34, tol: 0.6 },
  { scene: 'cin-codex', at: ['p', 0.5], sel: '.cin-lamp', read: 'tx', want: -0.08 + 0.5 * 0.34, of: 'self-w' },
  { scene: 'cin-codex', at: ['p', 0.55], sel: '.cin-codex-in', read: 'ty', want: (0.55 - 0.4) * 3, of: 'settle', only: 'phone' },
  { scene: 'cin-codex', at: ['handoff', 1], sel: ':scope > .cin-stage', pseudo: '::after', read: 'opacity', want: 0.62 },
  // 6. Full day
  { scene: 'cin-day', at: ['arrive', 0.575], sel: '.cin-open', read: 'sy', want: (1 - 0.07 * 0.5) / 1.04 },
  { scene: 'cin-day', at: ['p', 0.1], sel: '.cin-invite', read: 'ty', want: (1 - 0.3) * 0.12, of: 'vh' },
  { scene: 'cin-day', at: ['p', 0.5], sel: '.cin-pano', read: 'tx', want: 0.06 + 0.5 * 0.94, of: 'pano' },
  { scene: 'cin-day', at: ['p', 0.5], sel: '.cin-invite', read: 'ty', want: 0 },
  // The corner sun (wide screens)
  { scene: 'cin-home', at: ['page', 0.5], sel: '.cin-arc-x', read: 'tx', want: 30, only: 'desktop' },
  { scene: 'cin-home', at: ['page', 0.5], sel: '.cin-arc b', read: 'ty', want: 0.25 * 20, only: 'desktop', tol: 0.6 },
];

/** What a browser without scroll-driven animations sees: no timelines, and the answer "no" when the page asks. */
const NO_TIMELINES = '\n.cin-home, .cin-home *, .cin-home *::before, .cin-home *::after { animation-timeline: auto !important; animation-range: normal !important; view-timeline: none !important; }\n.cin-home { --cs-play: paused; }\n';

async function parity() {
  const all: [string, BrowserType, boolean][] = [['chromium', chromium, false], ['webkit', webkit, false], ['firefox', firefox, false], ['chromium, scroll-driven animations switched off', chromium, true]];
  const engines = all.filter(([label]) => !arg('engine') || label === arg('engine'));
  const out: Record<string, unknown> = {};
  for (const [label, type, off] of engines) {
    let browser: Browser;
    try { browser = await (type === chromium ? launch() : type.launch()); } catch (e) { out[label] = { skipped: String(e).split('\n')[0].slice(0, 140) }; console.log(`${label}: skipped`); continue; }
    for (const prof of PROFILES) {
      // Firefox has no phone emulation in Playwright: a narrow desktop window stands in for it.
      const ctx = await browser.newContext(type === firefox ? { viewport: prof.viewport, locale: 'en-US' } : { viewport: prof.viewport, deviceScaleFactor: 2, hasTouch: prof.hasTouch, isMobile: prof.isMobile, locale: 'en-US' });
      if (off) {
        await ctx.addInitScript(() => { const real = CSS.supports.bind(CSS); CSS.supports = ((a: string, b?: string) => (/animation-timeline/.test(a) ? false : b === undefined ? real(a) : real(a, b))) as typeof CSS.supports; });
        await ctx.route(/\.css(\?|$)/, async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()) + NO_TIMELINES }); });
      }
      const page = await ctx.newPage();
      await page.goto(BASE + PATH, { waitUntil: 'load' });
      await page.waitForTimeout(2500);
      await unsnap(page);
      const map = await scenes(page);
      const native = await page.evaluate(() => CSS.supports('animation-timeline: view()'));
      const rows: { probe: string; want: number; got: number | null; ok: boolean }[] = [];
      const mine = PROBES.filter((q) => !q.only || q.only === prof.name);
      const spots = [...new Set(mine.map((q) => `${q.scene}|${q.at[0]}|${q.at[1]}`))];
      for (const spot of spots) {
        const [scene, kind, v] = spot.split('|');
        const s = map.find((k) => k.name === scene);
        const f = Number(v);
        const vh = prof.viewport.height;
        const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        const y = kind === 'page' ? f * total : !s ? -1 : kind === 'p' ? s.top + f * s.span : kind === 'arrive' ? s.top - (1 - f) * s.stage : kind === 'handoff' ? s.top + s.span + f * s.stage : s.top - vh * 0.85 + f * Math.max(vh * 0.6, s.height);
        if (y < 0 || (kind === 'p' && s && !s.pinned)) continue;
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y);
        await page.waitForTimeout(350);
        // The script fallback eases toward the scroll, as the page always did: wait until it has arrived (a slow renderer takes longer).
        if (!native) {
          const where = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'paused').map((a) => Number(a.currentTime).toFixed(2)).join()); // the paused ones are the ones the script moves
          // Three readings in a row that agree, not two: a software renderer (headless Firefox on a heavy scene) can go
          // a quarter of a second without drawing a frame, and two equal readings then only mean "no frame yet".
          for (let i = 0, same = 0, was = await where(); i < 140 && same < 3; i++) { await page.waitForTimeout(250); const now = await where(); same = now === was ? same + 1 : 0; was = now; }
        }
        for (const q of mine.filter((k) => `${k.scene}|${k.at[0]}|${k.at[1]}` === spot)) {
          const got = await page.evaluate(({ q }) => {
            const root = document.querySelector<HTMLElement>(`.${q.scene}`);
            const el = root?.querySelector<HTMLElement>(q.sel);
            if (!root || !el) return null;
            const cs = getComputedStyle(el, q.pseudo);
            if (cs.display === 'none') return null;
            const m = new DOMMatrixReadOnly(cs.transform === 'none' ? '' : cs.transform);
            const lift = (cs.translate === 'none' ? '0 0' : cs.translate).split(' ')[1] ?? '0'; // a length, or a percentage of the layer's own height
            const raw = q.read === 'opacity' ? Number(cs.opacity) : q.read === 'sx' ? m.a : q.read === 'sy' ? m.d : q.read === 'tx' ? m.e : q.read === 'ty' ? m.f : parseFloat(lift) * (lift.endsWith('%') ? el.offsetHeight / 100 : 1);
            const stage = root.querySelector<HTMLElement>(':scope > .cin-stage');
            const unit = !q.of ? 1 : q.of === 'vh' ? innerHeight : q.of === 'stage' ? (stage?.offsetHeight ?? 1) : q.of === 'self-w' ? el.offsetWidth : q.of === 'self-h' ? el.offsetHeight : q.of === 'settle' ? innerHeight - el.offsetHeight : q.of === 'pano' ? innerWidth - el.offsetWidth : 1;
            return { raw, unit };
          }, { q });
          if (!got) continue;
          const want = q.want * got.unit, tol = (q.tol ?? 0.015) * (q.of ? Math.abs(got.unit) : 1) + 0.5 * (q.read === 'opacity' || q.read === 'sx' || q.read === 'sy' ? 0 : 1);
          rows.push({ probe: `${q.scene} ${q.at[0]}=${+q.at[1].toFixed(3)} ${q.sel}${q.pseudo ?? ''} ${q.read}`, want: +want.toFixed(3), got: +got.raw.toFixed(3), ok: Math.abs(got.raw - want) <= tol });
        }
      }
      const bad = rows.filter((r) => !r.ok);
      out[`${label} / ${prof.name}`] = { engine: `${type.name()} ${browser.version()}`, driver: native ? 'CSS scroll-driven animations' : 'script fallback', checked: rows.length, off: bad.length, rows };
      console.log(`${label} / ${prof.name} (${type.name()} ${browser.version()}, ${native ? 'CSS scroll-driven animations' : 'script fallback'}): ${rows.length - bad.length} of ${rows.length} layers where the original formulas put them`);
      for (const r of bad) console.log(`   OFF  ${r.probe}: want ${r.want}, got ${r.got}`);
      await ctx.close();
    }
    await browser.close();
  }
  writeFileSync(`${OUT}/parity.json`, JSON.stringify(out, null, 1));
}

if (has('parity')) { await parity(); process.exit(0); }
if (has('shots')) await shots();
if (!has('shots-only')) {
  const report = { base: BASE + PATH, cpuThrottle: THROTTLE, speedPxPerSec: SPEED, chromium: await chromiumRun(), webkit: has('no-webkit') ? { skipped: 'asked' } : await webkitRun() };
  writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
  const { drawnBy, ...c } = report.chromium as { drawnBy: string } & Record<string, { steadyScroll: ReturnType<typeof summarize>; animations: ReturnType<typeof verdicts>; flick?: unknown; scrollHeightPx: number; reachedPx: number }>;
  console.log(`Chromium draws with: ${drawnBy}`);
  for (const [name, r] of Object.entries(c)) {
    const s = r.steadyScroll;
    console.log(`\n== Chromium ${name} (CPU ${THROTTLE}x slower), page ${r.scrollHeightPx}px, reached ${r.reachedPx}px in ${s.seconds}s`);
    console.log(`   main thread: busy ${s.mainThreadBusyPct}% of the time, ${s.mainFrames} frames (${s.mainFramesPerSecond}/s), long tasks >50ms: ${s.longTasksOver50ms}, longest ${s.longestTaskMs}ms`);
    console.log(`   per main frame (ms): script ${s.perMainFrameMs.script}, style ${s.perMainFrameMs.style} (${s.elementsRestyledPerMainFrame} elements), layout ${s.perMainFrameMs.layout}, pre-paint ${s.perMainFrameMs.prePaint}, paint ${s.perMainFrameMs.paint}, commit ${s.perMainFrameMs.commit}`);
    console.log(`   totals (ms): script ${s.totalMs.script}, style ${s.totalMs.style}, layout ${s.totalMs.layout}, pre-paint ${s.totalMs.prePaint}, paint ${s.totalMs.paint}, raster ${s.totalMs.raster} in ${s.rasterTasks} tasks; forced style/layout inside script ${s.forcedStyleLayoutInScriptMs}`);
    console.log(`   compositor frames: whole ${s.compositorFrames.whole}, main part missing ${s.compositorFrames.partial}, dropped ${s.compositorFrames.dropped} → late or dropped ${s.lateOrDroppedPct}%`);
    for (const [label, an] of [['scroll-driven animations', r.animations.filter((x) => x.scrollDriven)], ['other animations and transitions', r.animations.filter((x) => !x.scrollDriven)]] as const) {
      const sum = (k: 'count' | 'accepted' | 'waiting' | 'refused') => an.reduce((a, x) => a + x[k], 0);
      console.log(`   ${label}: ${sum('count')} started; on the compositor ${sum('accepted')}, not drawn yet when asked ${sum('waiting')}, refused ${sum('refused')}`);
      for (const a of an.filter((x) => x.refused).slice(0, 30)) console.log(`     refused: ${a.name} x${a.refused} (${a.why})`);
    }
    if (r.flick) console.log(`   flick: ${JSON.stringify(r.flick, null, 1)}`);
  }
  console.log('\n== WebKit', JSON.stringify(report.webkit, null, 1));
  console.log(`\nreport: ${OUT}/report.json`);
}
