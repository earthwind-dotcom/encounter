'use client';

/**
 * One landscape behind a page (2027-01-01, sample screens). The photograph stays while the page moves through it, the next one
 * comes up like a tide with the section it belongs to, and the slabs of glass (slab.ts) are cut from it. Only transform and
 * opacity move. Every scene is a real place, credited in its own section. Without scripts the sections stand on plain grounds.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Slabs, type Rect, type Scene as Drawn } from './slab';
import { LAND, type SceneName } from './scenes';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => x * x * (3 - 2 * x);
const PHONE = '(max-aspect-ratio: 3/4)';
/** How much of the window the next scene takes to come up. */
const SOFT = 0.34;

export function Land({ scenes, className = '', children }: { scenes: SceneName[]; className?: string; children: ReactNode }) {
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
    const sun = el.querySelector<HTMLElement>('[data-sun]');
    const horizon = el.querySelector<HTMLElement>('[data-horizon]');
    const canvases = [...el.querySelectorAll<HTMLCanvasElement>('.slab > canvas')];
    const phone = matchMedia(PHONE);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const night = matchMedia('(prefers-color-scheme: dark)');
    let raf = 0;
    let over = false;
    let light = -0.7;
    const wake = () => {
      if (!raf && !over) raf = requestAnimationFrame(draw);
    };
    const glass = Slabs.make(wake);

    function draw() {
      raf = 0;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const top = stage.getBoundingClientRect().top;
      const box = el.getBoundingClientRect();
      const ph = phone.matches;
      const dark = doc.dataset.theme === 'dark' || (doc.dataset.theme !== 'light' && night.matches);
      const soft = h * SOFT;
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
          const from = tops[i] - soft / 2;
          const y = i ? Math.max(-soft, from) : -soft;
          const next = after > 0 ? tops[after] : box.bottom - top;
          const on = y < h && !(after > 0 && next + soft / 2 <= 0);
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
          if (L.glow && sun && horizon) {
            const s = sun.getBoundingClientRect();
            x = clamp(s.left + s.width / 2 - (ph ? 0.5 : L.glow[0]) * W, w - W, 0);
            const line = horizon.getBoundingClientRect().top - top - tops[0];
            Y = mix(clamp(line - L.glow[1] * H, h - H, 0), h - H, ease(q) * 0.8);
          }
          const v = dark ? L.dark : L.light;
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
      doc.dataset.land = paper && rest > 0.5 ? 'paper' : box.bottom < 60 ? 'end' : 'scene';
      doc.dataset.landFoot = page && page.top < innerHeight - 90 && leave < 0.9 ? 'paper' : box.bottom < innerHeight - 40 ? 'end' : 'scene';
      if (!glass || !seen.length) return;
      for (const l of layers) if (l.im.complete) glass.take(l.im.currentSrc || l.im.src);
      const [a, b] = seen.slice(-2);
      const ok = glass.draw(canvases, { from: a.s, to: b ? b.s : null, y: b ? b.y : 0, soft, top, tall: h, dark, light });
      el.toggleAttribute('data-slabs', ok);
    }

    const point = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      light = Math.atan2(e.clientX - innerWidth / 2, innerHeight / 2 - e.clientY);
      wake();
    };
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    addEventListener('pointermove', point, { passive: true });
    for (const m of [phone, still, night]) m.addEventListener('change', wake);
    const ro = new ResizeObserver(wake);
    ro.observe(el);
    for (const c of canvases) ro.observe(c.parentElement!);
    const mo = new MutationObserver(wake);
    mo.observe(doc, { attributes: true, attributeFilter: ['data-theme'] });
    for (const l of layers) l.im.addEventListener('load', wake);
    const arrived = () => wake();
    sun?.addEventListener('animationend', arrived);
    draw();
    el.setAttribute('data-live', '');
    return () => {
      over = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      glass?.destroy();
      removeEventListener('scroll', wake);
      removeEventListener('resize', wake);
      removeEventListener('pointermove', point);
      for (const m of [phone, still, night]) m.removeEventListener('change', wake);
      for (const l of layers) l.im.removeEventListener('load', wake);
      sun?.removeEventListener('animationend', arrived);
      delete doc.dataset.land;
      delete doc.dataset.landFoot;
    };
  }, []);

  return (
    <div className={`ld ${className}`} ref={root}>
      <div className="ld-stage" aria-hidden="true">
        {scenes.map((n, i) => (
          <div key={n} className="ld-sc" data-sc={n}>
            {/* Already sized and compressed; the glass reads the same file. */}
            <picture className="ld-pic">
              <source media={PHONE} srcSet={LAND[n].phone.src} />
              <img src={LAND[n].src} alt="" fetchPriority={i ? 'low' : 'high'} loading={i ? 'lazy' : 'eager'} />
            </picture>
            <i className="dim" />
            <i className="low" />
          </div>
        ))}
      </div>
      {children}
    </div>
  );
}
