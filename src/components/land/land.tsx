'use client';

/**
 * One landscape behind a page (2027-01-01, sample screens). The photograph stays while the page moves through it, the next one
 * comes up like a tide with the section it belongs to, and the glass (liquid.ts) is cut from it: it swells toward the pointer,
 * gives under a press and runs together along a strand. Only transform, translate and opacity move. Every scene is a real place, credited in its own section. Without scripts the sections stand on plain grounds.
 */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Hand } from './hand';
import { Liquid, Spring, type Group, type Pool, type Rect, type Scene as Drawn, type Shape } from './liquid';
import { LAND, type SceneName } from './scenes';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => x * x * (3 - 2 * x);
const PHONE = '(max-aspect-ratio: 3/4)';
const NIGHT = '(prefers-color-scheme: dark)';
/** How much of the window the next scene takes to come up. */
const SOFT = 0.34;
/** Room round a pool for its shadow and for swelling. */
const PAD = 32;

const reach = (px: number, py: number, x: number, y: number, w: number, h: number, far: number) =>
  Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(px - x) - w / 2), Math.max(0, Math.abs(py - y) - h / 2)) / far);

/**
 * Gives every scene the photo of its theme: the one picked by hand if there is one, or the system's. The page holds the addresses
 * back in data-, so no other photo is asked for first. It runs as the page is read (START), and again when the theme changes.
 * It is turned into text for that, so it uses nothing from outside itself.
 */
function hang(stage: Element, phone: string, night: string) {
  const d = document.documentElement;
  try {
    const t = localStorage.getItem('enc-theme');
    if (!d.dataset.theme && (t === 'light' || t === 'dark')) d.dataset.theme = t;
  } catch {}
  const by = d.dataset.theme;
  for (const s of stage.querySelectorAll<HTMLSourceElement>('source')) {
    const at = s.dataset.at ?? '';
    const media = !at.includes('n') ? phone : by === 'light' ? 'not all' : [at.includes('p') && phone, by !== 'dark' && night].filter(Boolean).join(' and ') || 'all';
    if (s.media !== media) s.media = media;
    if (!s.srcset) s.srcset = s.dataset.src ?? '';
  }
  for (const i of stage.querySelectorAll('img')) if (!i.getAttribute('src')) i.src = i.dataset.src ?? '';
}
const START = `(${hang.toString()})(document.currentScript.parentElement,${JSON.stringify(PHONE)},${JSON.stringify(NIGHT)})`;

/** One piece of glass: an element with data-drop, or a button standing in one. */
class Plate {
  private s = new Spring(0, 300, 18);
  private ox = new Spring(0, 220, 16);
  private oy = new Spring(0, 220, 16);
  /** Left, top, width, height inside its pool. */
  box: Rect = [0, 0, 0, 0];
  readonly btn: boolean;
  constructor(readonly el: HTMLElement, private pool: HTMLElement, readonly up: Plate | null) {
    this.btn = !!up;
  }
  measure(px: number, py: number) {
    const r = this.el.getBoundingClientRect();
    const lean = this.up ?? this;
    const self = lean.el === this.pool;
    this.box = [r.left - px - (self ? 0 : lean.ox.x), r.top - py - (self ? 0 : lean.oy.x), r.width, r.height];
  }
  step(h: number, ptr: { x: number; y: number; on: boolean; down: Element | null }, px: number, py: number, calm: boolean) {
    const [l, t, w, hh] = this.box;
    const x = px + l + w / 2;
    const y = py + t + hh / 2;
    const big = w * hh > 150000;
    const p = calm || !ptr.on ? 0 : reach(ptr.x, ptr.y, x, y, w, hh, 60);
    this.s.to = ptr.down === this.el ? -1 : big ? p * 0.5 : p;
    const k = this.btn ? 0 : big ? 2.5 : 5;
    this.ox.to = p * clamp((ptr.x - x) * 0.03, -k, k);
    this.oy.to = p * clamp((ptr.y - y) * 0.06, -k, k);
    const a = this.s.step(h);
    const b = this.ox.step(h);
    const c = this.oy.step(h);
    if (b || c) this.el.style.translate = `${this.ox.x.toFixed(2)}px ${this.oy.x.toFixed(2)}px`;
    return a || b || c;
  }
  shape(px: number, py: number): Shape {
    const [l, t, w, h] = this.box;
    const lean = this.up ?? this;
    const self = lean.el === this.pool;
    const g = this.s.x * (this.btn ? 5 : 7);
    const d = this.el.dataset;
    return {
      x: px + l + w / 2 + (self ? 0 : lean.ox.x), y: py + t + h / 2 + (self ? 0 : lean.oy.x), w: w + g, h: h + g, r: this.btn ? 40 : Number(d.r) || 28,
      steady: this.btn ? (this.el.classList.contains('btn-ghost') ? 0.8 : 0.94) : undefined, signal: Number(d.signal) || 0, clear: Number(d.clear) || 0,
    };
  }
}

/** A canvas with its glass. `hand` is the first screen of the home page, which has a context of its own. */
class Water {
  plates: Plate[] = [];
  buttons: Plate[] = [];
  constructor(readonly el: HTMLElement, readonly canvas: HTMLCanvasElement, readonly hand: Hand | null) {}
  measure() {
    const r = this.el.getBoundingClientRect();
    const old = new Map([...this.plates, ...this.buttons].map((p) => [p.el, p]));
    const shown = (e: HTMLElement) => e.offsetWidth > 0;
    const drops = [this.el, ...this.el.querySelectorAll<HTMLElement>('[data-drop]')].filter((e) => e.hasAttribute('data-drop') && e.closest('[data-pool]') === this.el && shown(e));
    this.plates = drops.map((e) => old.get(e) ?? new Plate(e, this.el, null));
    this.buttons = this.plates.flatMap((p) => [...p.el.querySelectorAll<HTMLElement>('.btn')].filter(shown).map((e) => old.get(e) ?? new Plate(e, this.el, p)));
    for (const p of [...this.plates, ...this.buttons]) p.measure(r.left, r.top);
  }
}

/** Main and quiet buttons, in the site's own accents. */
const BUTTON: Record<'light' | 'dark', [[number, number, number], [number, number, number]]> = {
  light: [[0.522, 0.231, 0.106], [1, 0.99, 0.975]],
  dark: [[0.965, 0.698, 0.494], [0.25, 0.22, 0.37]],
};

/** The light over the home page's sky while the sun is held: cold and dim at the first session, warm and clear at the last. */
function morning(dark: boolean, t: number) {
  const [a, b] = dark ? [{ ink: [0.035, 0.04, 0.12], all: 0.7, low: 0.5 }, { ink: [0.12, 0.065, 0.1], all: 0.44, low: 0.42 }] : [{ ink: [0.86, 0.91, 1], all: 0.3, low: 0.12 }, { ink: [1, 0.95, 0.85], all: 0.08, low: 0.06 }];
  return { ink: a.ink.map((c, i) => mix(c, b.ink[i], t)) as [number, number, number], all: mix(a.all, b.all, t), low: mix(a.low, b.low, t) };
}

/** Where a scene's photo starts, for the style sheet: the same place the scripts put it, so it doesn't jump when they arrive. */
const crop = (n: SceneName): CSSProperties => {
  const { ratio, phone, x, y, zoom, glow } = LAND[n];
  return { '--r': ratio, '--rp': phone.ratio, '--x': x, '--xp': phone.x, '--y': y[0], '--z': zoom[0], ...(glow && { '--gx': glow[0], '--gy': glow[1] }) } as CSSProperties;
};

export function Land({ scenes, className = '', style, children }: { scenes: SceneName[]; className?: string; style?: CSSProperties; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current!;
    const stage = el.querySelector<HTMLElement>('.ld-stage')!;
    const doc = document.documentElement;
    const layers = [...stage.querySelectorAll<HTMLElement>('.ld-sc')].map((sc) => ({
      sc,
      pic: sc.querySelector<HTMLElement>('.ld-pic')!,
      im: sc.querySelector('img')!,
      dim: sc.querySelector<HTMLElement>('.dim')!,
      low: sc.querySelector<HTMLElement>('.low')!,
      name: sc.dataset.sc as SceneName,
    }));
    const starts = [...el.querySelectorAll<HTMLElement>('[data-scene]')];
    const paper = el.querySelector<HTMLElement>('[data-paper]');
    const horizon = el.querySelector<HTMLElement>('[data-horizon]');
    const phone = matchMedia(PHONE);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const night = matchMedia(NIGHT);
    let raf = 0;
    let over = false;
    let last = 0;
    let until = 0;
    let stale = true;
    const isDark = () => doc.dataset.theme === 'dark' || (doc.dataset.theme !== 'light' && night.matches);
    const sky = () => hang(stage, PHONE, NIGHT);
    const ptr = { x: -999, y: -999, on: false, down: null as Element | null };
    const lit = new Spring(0, 120, 20);
    const waves: { x: number; y: number; t: number; k: number }[] = [];
    const wake = (ms = 0) => {
      until = Math.max(until, performance.now() + ms);
      if (raf || over) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const nudge = () => wake();
    const calm = () => still.matches;
    const waters = [...el.querySelectorAll<HTMLElement>('[data-pool]')].map((p) => {
      const hand = p.dataset.hand === undefined ? null : new Hand(p, wake, calm);
      if (hand) hand.onland = (x, y) => waves.push({ x, y, t: performance.now(), k: 9 });
      return new Water(p, p.querySelector<HTMLCanvasElement>('canvas.pool-c')!, hand);
    });
    const held = waters.find((w) => w.hand) ?? null;
    const sheet = waters.length > (held ? 1 : 0) ? Liquid.make(nudge) : null;
    const own = held && Liquid.make(nudge, held.canvas);

    function tick(t: number) {
      raf = 0;
      const dt = Math.min(0.032, Math.max(0.001, (t - last) / 1000));
      last = t;
      if (stale) {
        stale = false;
        held?.hand!.fit();
        for (const w of waters) w.measure();
      }
      let busy = false;
      const near = waters.map((w) => [w, w.el.getBoundingClientRect()] as const).filter(([, r]) => r.bottom > -80 && r.top < innerHeight + 80);
      for (let i = 0; i < 4; i++) {
        busy = lit.step(dt / 4) || busy;
        for (const [w, r] of near) {
          for (const p of [...w.plates, ...w.buttons]) busy = p.step(dt / 4, ptr, r.left, r.top, calm()) || busy;
          if (w.hand) busy = w.hand.step(dt / 4, t) || busy;
        }
      }
      while (waves.length && t - waves[0].t > 1100) waves.shift();
      draw(t);
      if (busy || waves.length || t < until) raf ||= requestAnimationFrame(tick);
    }

    function draw(t: number) {
      held?.hand!.place();
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const top = stage.getBoundingClientRect().top;
      const box = el.getBoundingClientRect();
      const ph = phone.matches;
      const dark = isDark();
      const soft = h * SOFT;
      // How much of the change is still to come when the next section's top is reached. After a first screen you hold, all of it: that photo stays whole.
      const past = held ? soft : soft / 2;
      const tops = starts.map((s) => s.getBoundingClientRect().top - top);
      const seen: { s: Drawn; y: number }[] = [];
      // How far the page of paper has covered the window: the photo behind it settles into the margins.
      // It starts from where the page lies when the lesson opens, so the place is always seen in full first.
      const page = paper?.getBoundingClientRect();
      const first = page ? Math.min(h * 0.9, page.top - box.top) : 0;
      const cover = page ? clamp((first - (page.top - top)) / Math.max(h * 0.25, first - h * 0.2)) : 0;
      const leave = page ? clamp((h * 0.95 - (page.bottom - top)) / (h * 0.5)) : 0;
      const rest = ease(cover) * (1 - ease(leave));
      // A scene only gives way to one whose photo is here: on a slow line the last one stays up, never an empty ground.
      const here = layers.map((l, i) => !i || (l.im.complete && l.im.naturalWidth > 0));
      if (box.bottom > -60)
        layers.forEach((l, i) => {
          if (!here[i]) {
            l.sc.style.visibility = 'hidden';
            return;
          }
          const after = here.indexOf(true, i + 1);
          const from = tops[i] - soft + past;
          const y = i ? Math.max(-soft, from) : -soft;
          const next = after > 0 ? tops[after] : box.bottom - top;
          const on = y < h && !(after > 0 && next + past <= 0);
          l.sc.style.visibility = on ? 'visible' : 'hidden';
          if (!on) return;
          const coming = layers[i + 1]?.im;
          if (coming && l.im.complete && coming.loading === 'lazy') coming.loading = 'eager';
          const q = still.matches ? 0.3 : i ? clamp((h - tops[i]) / (next - tops[i] + h)) : clamp(-tops[0] / Math.max(1, next - tops[0]));
          const L = LAND[l.name];
          const ratio = ph ? L.phone.ratio : L.ratio;
          const zoom = mix(L.zoom[0], L.zoom[1], ease(q));
          const H = Math.max(w / ratio, h) * zoom;
          const W = H * ratio;
          let x = (w - W) * (ph ? L.phone.x : L.x);
          let Y = mix((h - H) * L.y[0], (h - H) * L.y[1], ease(q));
          // Before dawn the light on the water lies under the sun, and the far shore on the arc's own horizon.
          if (L.glow && held && horizon) {
            x = clamp(held.hand!.at[0] - (ph ? 0.5 : L.glow[0]) * W, w - W, 0);
            const line = horizon.getBoundingClientRect().top - top - tops[0];
            Y = mix(clamp(line - L.glow[1] * H, h - H, 0), h - H, ease(q) * 0.8);
          }
          const v = L.glow && held ? morning(dark, held.hand!.dawn) : dark ? L.dark : L.light;
          const ink = rest ? (v.ink.map((c, k) => mix(c, (dark ? [0.063, 0.055, 0.09] : [0.95, 0.915, 0.87])[k], rest)) as [number, number, number]) : v.ink;
          const all = mix(v.all, dark ? 0.9 : 0.8, rest);
          const low = mix(v.low, 0, rest);
          const rgb = `rgb(${ink.map((c) => Math.round(c * 255)).join(' ')})`;
          l.sc.style.transform = i ? `translate3d(0,${y}px,0)` : '';
          l.pic.style.transform = `translate3d(${x}px,${Y - (i ? y : 0)}px,0) scale(${W / l.pic.offsetWidth})`;
          for (const [n, o] of [[l.dim, all], [l.low, low]] as const) {
            n.style.color = rgb;
            n.style.opacity = String(o);
            n.style.transform = i ? `translate3d(0,${-y}px,0)` : '';
          }
          seen.push({ s: { src: l.im.currentSrc || l.im.src, rect: [x, Y + top, W, H] as Rect, veil: [...ink, all], low }, y: y + top });
        });
      if (!seen.length) return;
      for (const l of layers)
        if (l.im.complete) {
          sheet?.take(l.im.currentSrc || l.im.src);
          if (l === layers[0] || l === layers[1]) own?.take(l.im.currentSrc || l.im.src);
        }
      const [a, b] = seen.slice(-2);
      const hand = held?.hand;
      const view = {
        from: a.s, to: b ? b.s : null, y: b ? b.y : 0, soft, top, tall: h, dark,
        pointer: [ptr.x, ptr.y, lit.x] as [number, number, number],
        sun: hand ? ([...hand.at, 1, ph ? 150 : 240] as Rect) : null,
        ripples: waves.map(({ x, y, t: t0, k }): Rect => [x, y, 14 + ((t - t0) / 1100) * 380, k * (1 - (t - t0) / 1100) ** 2]),
      };
      const pools: Pool[] = [];
      let front: Pool | null = null;
      for (const w of waters) {
        const r = w.el.getBoundingClientRect();
        if (r.bottom < -80 || r.top > innerHeight + 80) continue;
        const steady = dark ? 0.66 : 0.72;
        const shapes = w.plates.map((p): Shape => {
          const s = p.shape(r.left, r.top);
          return { ...s, steady: steady + (Number(p.el.dataset.steady) || 0) };
        });
        const made = w.hand?.groups(shapes[0], ph);
        // Along a strand the drops are joined by a neck; everywhere else each piece stands by itself.
        const strand = w.el.dataset.pool === 'strand';
        const necks = strand
          ? shapes.slice(1).map((s, i): Shape => {
              const q = shapes[i];
              const down = s.y - s.h / 2 > q.y + q.h / 2 - 2;
              return down
                ? { x: Math.max(q.x - q.w / 2, s.x - s.w / 2) + 43, y: (q.y + q.h / 2 + s.y - s.h / 2) / 2, w: 7, h: s.y - s.h / 2 - q.y - q.h / 2 + 12, r: 4, steady: 0.4 }
                : { x: (q.x + q.w / 2 + s.x - s.w / 2) / 2, y: (q.y + s.y) / 2, w: s.x - s.w / 2 - q.x - q.w / 2 + 12, h: 7, r: 4, steady: 0.4 };
            })
          : [];
        const glass: Group[] = strand
          ? [{ join: 24, rim: 20, bend: 1.5, shapes: [...necks, ...shapes] }]
          : shapes.map((s, i) => ({ join: 40, rim: i || !w.hand ? 26 : 34, bend: 1.4, shapes: [s, ...(i ? [] : (made?.inCard ?? []))] }));
        const tones = dark ? BUTTON.dark : BUTTON.light;
        const buttons: Group[] = w.buttons.map((p) => ({ join: 8, rim: 13, bend: 1.3, tint: p.el.classList.contains('btn-ghost') ? tones[1] : tones[0], shapes: [p.shape(r.left, r.top)] }));
        const box = w.hand ? w.canvas.getBoundingClientRect() : new DOMRect(r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2);
        const pool = { canvas: w.canvas, box, groups: [...(made?.under ?? []), ...glass, ...buttons, ...(made?.over ?? [])] };
        if (w.hand) front = pool;
        else pools.push(pool);
      }
      if (sheet) el.toggleAttribute('data-glass', sheet.draw(pools, view));
      if (own && held && front) {
        // The canvas is hidden until its photo is here, so the draw that shows it had no size to draw in: once more, now that it has.
        const dry = !held.el.hasAttribute('data-wet');
        if (held.el.toggleAttribute('data-wet', own.draw([front], view)) && dry) nudge();
      }
    }

    const point = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      ptr.on = true;
      lit.to = 1;
      wake(60);
    };
    const press = (e: PointerEvent) => {
      const on = (e.target as Element).closest?.('.btn, [data-drop]');
      if (!on || !el.contains(on) || calm()) return;
      ptr.down = on;
      waves.push({ x: e.clientX, y: e.clientY, t: performance.now(), k: 5 });
      wake(200);
    };
    const lift = () => {
      ptr.down = null;
      wake(200);
    };
    const leave = () => {
      ptr.on = false;
      lit.to = 0;
      lift();
    };
    const again = () => {
      stale = true;
      wake();
    };
    addEventListener('scroll', nudge, { passive: true });
    addEventListener('resize', again);
    addEventListener('pointermove', point, { passive: true });
    addEventListener('pointerdown', press, { passive: true });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, lift, { passive: true });
    doc.addEventListener('pointerleave', leave);
    for (const m of [phone, still, night]) m.addEventListener('change', again);
    const ro = new ResizeObserver(again);
    ro.observe(el);
    for (const w of waters) for (const d of [w.el, ...w.el.querySelectorAll('[data-drop]')]) ro.observe(d);
    // The card's words change as the sun moves, and with them its size and its buttons.
    const words = new MutationObserver(again);
    for (const w of waters) words.observe(w.el, { childList: true, subtree: true, characterData: true });
    sky();
    const mo = new MutationObserver(() => {
      sky();
      nudge();
    });
    mo.observe(doc, { attributes: true, attributeFilter: ['data-theme'] });
    for (const l of layers) l.im.addEventListener('load', nudge);
    document.fonts.ready.then(again);
    // Live first: the photo is measured in the style it will keep, so it doesn't jump for a frame.
    el.setAttribute('data-live', '');
    draw(performance.now());
    wake();
    return () => {
      over = true;
      cancelAnimationFrame(raf);
      for (const o of [ro, words, mo]) o.disconnect();
      sheet?.destroy();
      own?.destroy();
      held?.hand!.destroy();
      removeEventListener('scroll', nudge);
      removeEventListener('resize', again);
      removeEventListener('pointermove', point);
      removeEventListener('pointerdown', press);
      for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, lift);
      doc.removeEventListener('pointerleave', leave);
      for (const m of [phone, still, night]) m.removeEventListener('change', again);
      for (const l of layers) l.im.removeEventListener('load', nudge);
    };
  }, []);

  return (
    <div className={`ld ${className}`} style={style} ref={root}>
      <div className="ld-stage" aria-hidden="true">
        {scenes.map((n, i) => (
          <div key={n} className="ld-sc" data-sc={n} style={crop(n)}>
            {/* Already sized and compressed; the glass reads the same file. `hang` fills in the addresses. */}
            <picture className="ld-pic">
              {LAND[n].day && <source data-at="np" data-src={LAND[n].phone.src} suppressHydrationWarning />}
              {LAND[n].day && <source data-at="n" data-src={LAND[n].src} suppressHydrationWarning />}
              <source data-at="p" data-src={LAND[n].day?.phone ?? LAND[n].phone.src} suppressHydrationWarning />
              <img data-src={LAND[n].day?.src ?? LAND[n].src} alt="" fetchPriority={i ? 'low' : 'high'} loading={i ? 'lazy' : 'eager'} suppressHydrationWarning />
            </picture>
            {!i && (
              <noscript>
                <picture className="ld-pic">
                  {LAND[n].day && <source media={`${PHONE} and ${NIGHT}`} srcSet={LAND[n].phone.src} />}
                  {LAND[n].day && <source media={NIGHT} srcSet={LAND[n].src} />}
                  <source media={PHONE} srcSet={LAND[n].day?.phone ?? LAND[n].phone.src} />
                  <img src={LAND[n].day?.src ?? LAND[n].src} alt="" />
                </picture>
              </noscript>
            )}
            <i className="dim" />
            <i className="low" />
          </div>
        ))}
        {/* Our own text, nothing typed by a person. It is for the page as it's read; after that the effect below hangs the photos. */}
        <script type={typeof window === 'undefined' ? undefined : 'text/plain'} dangerouslySetInnerHTML={{ __html: START }} suppressHydrationWarning />
      </div>
      {children}
    </div>
  );
}
