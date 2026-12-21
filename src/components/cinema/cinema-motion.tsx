'use client';

import { useEffect } from 'react';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * The home page's script. The motion that follows the scroll is not here: it is CSS scroll-driven
 * animation (cinema-home.css), which the browser runs off the main thread. What is left is state:
 * which part of the course is lit, the name of the hour, the tone of the header, the stars and the
 * water (drawn on canvases), the pointer, and the doors' keyboard and swipe handling.
 *
 * Two rules keep it cheap. Positions are measured once, and again only when the page changes size,
 * so a scroll reads one number (scrollY) and no layout. And nothing is written unless a state has
 * changed, never to a scene or the page root, where every descendant would have to be restyled.
 *
 * A browser without scroll-driven animations gets the same keyframes, paused, and `drive` below
 * moves each one to the right moment from the cached positions.
 */
export function CinemaMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const home = document.querySelector<HTMLElement>('.cin-home');
    if (!home) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const native = typeof CSS !== 'undefined' && CSS.supports('animation-timeline: view()');
    const pair = (s: string) => s.split(',').map(Number);
    const scenes = [...home.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => ({
      el,
      stage: el.querySelector<HTMLElement>(':scope > .cin-stage') ?? el,
      under: 'under' in el.dataset,
      top: 0, height: 0, h: 1, span: 1, pinned: false,
      parts: [...el.querySelectorAll<HTMLElement>('[data-range]')].map((n) => ({ n, w: pair(n.dataset.range!) })),
      at: [...el.querySelectorAll<HTMLElement>('[data-at]')].map((n) => ({ n, x: Number(n.dataset.at) })),
      here: null as HTMLElement | null,
    }));
    type Scene = (typeof scenes)[number];
    const hero = scenes.find((s) => 'hero' in s.el.dataset);
    const doors = scenes.find((s) => 'doors' in s.el.dataset);
    const bands = [...home.querySelectorAll<HTMLElement>('.cin-paper, [data-scene]')].map((el) => ({ el, top: 0, bottom: 0, night: 'scene' in el.dataset && !('day' in el.dataset) }));
    const drifts = [...home.querySelectorAll<HTMLElement>('[data-drift]')].map((el) => ({ el, top: 0, height: 1 }));
    const names = [...home.querySelectorAll<HTMLElement>('.cin-hud [data-sky]')];

    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    home.querySelectorAll('[data-reveal]').forEach((n) => io.observe(n));

    // Where everything is, in page coordinates. The only place that reads layout.
    let vh = innerHeight, max = 1;
    const measure = () => {
      const y = scrollY;
      vh = innerHeight;
      max = Math.max(1, root.scrollHeight - vh);
      for (const s of scenes) {
        const r = s.el.getBoundingClientRect();
        s.top = r.top + y;
        s.height = r.height;
        s.h = Math.max(1, s.stage.offsetHeight);
        // A pinned scene runs while its stage is stuck; a scene that simply flows runs as it passes by.
        s.pinned = getComputedStyle(s.stage).position === 'sticky' && r.height > s.h * 1.2;
        // The last screen of a scene that stays under the next one is the hand-off, not part of its story.
        s.span = Math.max(1, r.height - s.h - (s.under ? s.h : 0));
      }
      for (const b of bands) { const r = b.el.getBoundingClientRect(); b.top = r.top + y; b.bottom = r.bottom + y; }
      for (const d of drifts) { const r = d.el.getBoundingClientRect(); d.top = r.top + y; d.height = Math.max(1, r.height); }
    };
    /** A scene's story, 0 to 1 (not clamped), with the page scrolled to y. */
    const story = (s: Scene, y: number) => (s.pinned ? (y - s.top) / s.span : (y + vh * 0.85 - s.top) / Math.max(vh * 0.6, s.height));

    // Stars: drawn once, denser toward the top. Two layers twinkle by fading against each other.
    const stars = () => home.querySelectorAll<HTMLCanvasElement>('.cin-stars canvas').forEach((c, k) => {
      const w = (c.width = Math.min(2400, c.clientWidth * Math.min(2, devicePixelRatio)));
      const h = (c.height = Math.round((w * c.clientHeight) / Math.max(1, c.clientWidth)));
      const g = c.getContext('2d');
      if (!g) return;
      let s = 7 + k * 91;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 260; i++) {
        const y = r() ** 1.7;
        g.globalAlpha = (0.25 + r() * 0.75) * (1 - y * 0.8);
        g.fillStyle = r() > 0.8 ? '#ffe2c4' : '#e8eeff';
        g.beginPath();
        g.arc(r() * w, y * h, (0.35 + r() ** 5 * 1.5) * (w / 1200), 0, 7);
        g.fill();
      }
    });

    // The lake never quite holds still: small glints under the glow, gathering into the sun's path once it is up.
    // It runs only while the first scene is on the screen, which an observer reports (no measuring per frame).
    const water = home.querySelector<HTMLCanvasElement>('.cin-water');
    const wet = water?.getContext('2d');
    const glints = Array.from({ length: 150 }, (_, i) => ({ u: ((i * 0.61803) % 1) - 0.5, v: ((i * 0.75487) % 1), r: ((i * 0.56984) % 1), s: 0.6 + ((i * 0.3301) % 1) * 1.7 }));
    let wave = 0, waveAt = 0, seen = true;
    const ripple = (t: number) => {
      wave = 0;
      if (!water || !wet || !hero || document.hidden || !seen) return;
      wave = requestAnimationFrame(ripple);
      if (t - waveAt < 33) return;
      waveAt = t;
      const p = clamp(story(hero, scrollY)), W = water.width, H = water.height;
      wet.clearRect(0, 0, W, H);
      const up = clamp((p - 0.74) * 5), dim = clamp((p - 0.16) * 2.4);
      if (dim <= 0) return;
      for (const g of glints) {
        const a = Math.max(0, Math.sin(t / 1000 * g.s * 2.2 + g.r * 40)) ** 3;
        if (a < 0.04) continue;
        const spread = (0.95 - up * 0.82) * (0.55 + g.v * 0.6);
        const x = (0.45 + up * 0.04 + g.u * spread + Math.sin(t / 2600 + g.r * 9) * 0.006) * W, y = (0.06 + g.v * (0.7 - Math.abs(g.u) * 0.25)) * H;
        wet.globalAlpha = a * dim * (0.3 + up * 0.6) * (1 - Math.abs(g.u) * 0.9);
        wet.fillStyle = up > 0.5 ? '#ffe9ba' : '#ffc79c';
        wet.beginPath();
        wet.ellipse(x, y, W * (0.004 + g.v * 0.009) * (0.6 + g.r), Math.max(0.7, H * 0.0045 * (0.6 + g.v)), 0, 0, 7);
        wet.fill();
      }
    };
    const float = () => { if (!wave && !still) wave = requestAnimationFrame(ripple); };
    const fit = () => { if (water) { water.width = Math.min(900, water.clientWidth * Math.min(2, devicePixelRatio)); water.height = Math.round((water.width * water.clientHeight) / Math.max(1, water.clientWidth)); } };
    // Out of sight (its foot above the top fifth of the screen), the scene's loops stop: the water here, the rest in CSS.
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; hero?.el.classList.toggle('is-off', !seen); float(); }, { rootMargin: '-20% 0px 0px 0px' });
    if (hero) watch.observe(hero.el);
    // The site's own drifting backdrop is covered by this page until the footer comes up: it runs only then (see the CSS).
    const foot = home.closest('main')?.nextElementSibling;
    const end = new IntersectionObserver(([e]) => { if (e.isIntersecting) root.dataset.skyEnd = ''; else delete root.dataset.skyEnd; }, { rootMargin: '0px 0px 20% 0px' });
    if (foot) end.observe(foot);

    // State that follows the scroll. classList.toggle and the comparisons below write nothing when nothing changed.
    let sky = -1, toneTop = '', toneFoot = '';
    const tone = (at: number) => {
      let t = 'day';
      for (const b of bands) if (b.top <= at && b.bottom > at) t = b.night ? 'night' : 'day';
      return t;
    };
    const state = (y: number) => {
      for (const s of scenes) {
        if (still || (!s.parts.length && !s.at.length) || y + vh * 2 < s.top || y > s.top + s.height + vh) continue;
        const t = clamp((clamp(story(s, y)) - 0.06) / 0.86);
        s.parts.forEach(({ n, w }, i) => {
          n.classList.toggle('is-lit', t > w[0]);
          n.classList.toggle('is-now', t >= w[0] && (t < w[1] || i === s.parts.length - 1));
        });
        if (s.at.length) {
          const here = s.at.reduce((a, b) => (Math.abs(b.x - t) < Math.abs(a.x - t) ? b : a)).n;
          if (here !== s.here) { s.here?.classList.remove('is-here'); here.classList.add('is-here'); s.here = here; }
        }
      }
      const hp = hero ? clamp(story(hero, y)) : 1, g = clamp(y / max);
      hero?.el.classList.toggle('is-up', hp > 0.5);
      const now = hp < 0.35 ? 0 : hp < 0.74 ? 1 : g < 0.36 ? 2 : g < 0.82 ? 3 : 4;
      if (now !== sky) { sky = now; names.forEach((n, i) => n.classList.toggle('is-on', i === now)); }
      // The header and the corner sun take night colors over the dark scenes, day colors over paper.
      const a = tone(y + 44), b = tone(y + vh - 40);
      if (a !== toneTop) root.dataset.sky = toneTop = a;
      if (b !== toneFoot) root.dataset.skyFoot = toneFoot = b;
    };

    // The fallback driver: the stylesheet's own animations, paused, each moved to where the scroll says it is.
    // The first letters of a keyframe's name say which stretch it follows (see the top of the staging in the CSS).
    type Drive = { a: Animation; kind: string; s?: Scene; box?: (typeof drifts)[number]; lo: number; hi: number; ms: number; t: number };
    let drives: Drive[] = [];
    let eased = scrollY;
    const collect = () => {
      drives = native || still ? [] : home.getAnimations({ subtree: true }).flatMap((a): Drive[] => {
        const name = (a as CSSAnimation).animationName ?? '';
        const fx = a.effect as KeyframeEffect | null;
        const n = fx?.target as HTMLElement | null | undefined;
        if (!/^c[sexvg]-/.test(name) || !fx || !n) return [];
        const cs = getComputedStyle(n, fx.pseudoElement ?? undefined);
        const num = (v: string, d: number) => { const x = parseFloat(cs.getPropertyValue(v)); return Number.isFinite(x) ? x : d; };
        a.pause();
        return [{ a, kind: name[1], s: scenes.find((s) => s.el.contains(n)), box: drifts.find((d) => d.el.contains(n)), lo: num('--a', 0), hi: num('--b', 1), ms: Number(fx.getComputedTiming().duration) || 1000, t: NaN }];
      });
    };
    const drive = (y: number) => {
      // The story eases after the scroll, as it always has here; arrivals and hand-offs are edges of the page and must not lag.
      eased += (y - eased) * 0.13;
      if (Math.abs(y - eased) < 0.5) eased = y;
      for (const d of drives) {
        const s = d.s;
        let v: number;
        if (d.kind === 'g') v = y / max;
        else if (d.kind === 'v') v = d.box ? (y + vh - d.box.top) / (vh + d.box.height) : 0;
        else if (!s) continue;
        else if (d.kind === 'x') v = (y - s.top - s.span) / s.h;
        else if (d.kind === 'e') v = (1 - (s.top - y) / s.h - d.lo) / (d.hi - d.lo);
        else v = (story(s, eased) - d.lo) / (d.hi - d.lo);
        // Before its stretch, inside it, or after: the animation's own fill mode then decides what shows.
        const t = v <= 0 ? -1 : v >= 1 ? d.ms : v * d.ms;
        if (t !== d.t) d.a.currentTime = d.t = t;
      }
      return eased !== y;
    };

    // The pointer (mice only) nudges four layers. `translate` is set on those four and nowhere else.
    const sway = ([['.cin-plate', -14, -8, 'px'], ['.cin-rocks', -30, -12, 'px'], ['.cin-title', 10, 0, 'px'], ['.cin-lamp', 12, 10, '%']] as const).flatMap(([q, x, y, unit]) => {
      const n = home.querySelector<HTMLElement>(q);
      const s = n && scenes.find((k) => k.el.contains(n));
      return n && s ? [{ n, s, x, y, unit }] : [];
    });
    let mx = 0, my = 0, tx = 0, ty = 0;
    const lean = (y: number) => {
      if (Math.abs(tx - mx) + Math.abs(ty - my) < 0.002) return false;
      mx += (tx - mx) * 0.07;
      my += (ty - my) * 0.07;
      for (const k of sway) {
        if (y + vh < k.s.top || y > k.s.top + k.s.height) continue;
        k.n.style.translate = `${(mx * k.x).toFixed(2)}${k.unit} ${(my * k.y).toFixed(2)}${k.unit}`;
      }
      return true;
    };

    let raf = 0;
    const frame = () => {
      raf = 0;
      const y = scrollY;
      state(y);
      const easing = drives.length > 0 && drive(y);
      if (lean(y) || easing) ask();
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || still) return; tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; ask(); };

    // The doors: where each one rests in the scroll, for the keyboard and for a sideways swipe.
    const count = doors ? doors.el.querySelectorAll('[data-door]').length - 1 : 0;
    const toDoor = (i: number, behavior: ScrollBehavior) => { if (doors && count > 0) scrollTo({ top: doors.top + (0.06 + (clamp(i, 0, count) / count) * 0.88) * doors.span, behavior }); };
    // Keyboard: focusing a link in a door that is off to the side scrolls the page to that door.
    const onFocus = (e: FocusEvent) => {
      const d = (e.target as HTMLElement).closest<HTMLElement>('[data-door]');
      if (!d || still || !(e.target as HTMLElement).matches(':focus-visible')) return;
      toDoor(Number(d.dataset.door), 'instant');
    };
    // Phones: the doors move sideways, so a sideways swipe turns them too.
    let sx = 0, sy = 0;
    const onDown = (e: TouchEvent) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
    const onUp = (e: TouchEvent) => {
      if (!doors || still) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      const now = Math.round(clamp((story(doors, scrollY) - 0.06) / 0.88) * count);
      toDoor(now + (dx < 0 ? 1 : -1), 'smooth');
    };

    // A phone's address bar folding away fires resize too; only a real change of width redraws the canvases.
    let wide = innerWidth;
    const redraw = () => { stars(); fit(); };
    const settle = () => { measure(); collect(); ask(); };
    const onResize = () => { if (innerWidth !== wide) { wide = innerWidth; redraw(); } settle(); };
    // Fonts and pictures arriving change the page's height without a resize.
    const sized = new ResizeObserver(settle);
    sized.observe(home);

    if (still) home.querySelectorAll('.cin-part').forEach((n) => n.classList.add('is-lit', 'is-now'));
    redraw();
    settle();
    // The scroll cue answers a press too: on to the first sentence, where a flick would have stopped.
    const cue = hero?.el.querySelector<HTMLElement>('[data-cue]');
    const onCue = () => { if (hero && scrollY < hero.top + hero.span * 0.06) scrollTo({ top: hero.top + hero.span * 0.27, behavior: 'smooth' }); };
    cue?.addEventListener('click', onCue);
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', onResize);
    addEventListener('pointermove', onMove, { passive: true });
    home.addEventListener('focusin', onFocus);
    doors?.el.addEventListener('touchstart', onDown, { passive: true });
    doors?.el.addEventListener('touchend', onUp, { passive: true });
    document.addEventListener('visibilitychange', float);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(wave);
      cue?.removeEventListener('click', onCue);
      document.removeEventListener('visibilitychange', float);
      doors?.el.removeEventListener('touchstart', onDown);
      doors?.el.removeEventListener('touchend', onUp);
      io.disconnect();
      watch.disconnect();
      end.disconnect();
      delete root.dataset.skyEnd;
      sized.disconnect();
      removeEventListener('scroll', ask);
      removeEventListener('resize', onResize);
      removeEventListener('pointermove', onMove);
      home.removeEventListener('focusin', onFocus);
      delete root.dataset.sky;
      delete root.dataset.skyFoot;
    };
  }, []);
  return null;
}
