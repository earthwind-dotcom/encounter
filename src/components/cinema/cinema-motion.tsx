'use client';

import { useEffect } from 'react';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const out = (t: number) => 1 - (1 - t) ** 3;
const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * The home page's scroll and pointer motion. One loop, which runs only while something is moving,
 * writes custom properties; the CSS does the rest with transforms and opacity. Does nothing with
 * reduced motion (the CSS stacks the scenes instead).
 */
export function CinemaMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const home = document.querySelector<HTMLElement>('.cin-home');
    if (!home) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pair = (s: string) => s.split(',').map(Number);
    const scenes = [...home.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => ({
      el,
      p: -1,
      ins: [...el.querySelectorAll<HTMLElement>('[data-in]')].map((n) => ({ n, w: pair(n.dataset.in!) })),
      wins: [...el.querySelectorAll<HTMLElement>('[data-win]')].map((n) => ({ n, w: pair(n.dataset.win!) })),
      parts: [...el.querySelectorAll<HTMLElement>('[data-range]')].map((n) => ({ n, w: pair(n.dataset.range!) })),
      stage: el.firstElementChild as HTMLElement,
      under: 'under' in el.dataset,
      enter: 'enter' in el.dataset,
      at: [...el.querySelectorAll<HTMLElement>('[data-at]')].map((n) => ({ n, x: Number(n.dataset.at) })),
      doors: [...el.querySelectorAll<HTMLElement>('[data-door]')],
      dots: [...el.querySelectorAll<HTMLElement>('.cin-dots i')],
    }));
    const hero = home.querySelector<HTMLElement>('[data-hero]');
    const lit = home.querySelector<HTMLElement>('.cin-codex');
    const bands = [...home.querySelectorAll<HTMLElement>('.cin-paper, [data-scene]')];
    const drift = [...home.querySelectorAll<HTMLElement>('[data-drift]')];
    const names = [...home.querySelectorAll<HTMLElement>('.cin-hud [data-sky]')];

    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    home.querySelectorAll('[data-reveal]').forEach((n) => io.observe(n));

    // Stars: drawn once, denser toward the top. Two layers twinkle by fading against each other.
    const stars = () => home.querySelectorAll<HTMLCanvasElement>('.cin-stars').forEach((c, k) => {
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
    stars();

    // The lake never quite holds still: small glints under the glow, gathering into the sun's path once it is up.
    const water = home.querySelector<HTMLCanvasElement>('.cin-water');
    const wet = water?.getContext('2d');
    const glints = Array.from({ length: 150 }, (_, i) => ({ u: ((i * 0.61803) % 1) - 0.5, v: ((i * 0.75487) % 1), r: ((i * 0.56984) % 1), s: 0.6 + ((i * 0.3301) % 1) * 1.7 }));
    let wave = 0, waveAt = 0;
    const ripple = (t: number) => {
      wave = 0;
      if (!water || !wet || !hero || document.hidden || hero.getBoundingClientRect().bottom < innerHeight * 0.2) return;
      wave = requestAnimationFrame(ripple);
      if (t - waveAt < 33) return;
      waveAt = t;
      const p = scenes[0].p, W = water.width, H = water.height;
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
    fit();

    let raf = 0, mx = 0, my = 0, tx = 0, ty = 0, sky = -1;
    const frame = () => {
      raf = 0;
      const vh = innerHeight;
      let moving = false;
      mx += (tx - mx) * 0.07;
      my += (ty - my) * 0.07;
      if (Math.abs(tx - mx) + Math.abs(ty - my) > 0.002) moving = true;
      // Read every position first, then write, so the browser lays the page out once per frame.
      const rects = scenes.map((s) => ({ r: s.el.getBoundingClientRect(), h: s.stage.offsetHeight, pin: getComputedStyle(s.stage).position === 'sticky' }));
      const tops = bands.map((el) => ({ el, r: el.getBoundingClientRect() }));
      const drifts = drift.map((d) => d.getBoundingClientRect());
      const g = clamp(scrollY / Math.max(1, root.scrollHeight - vh));
      for (const el of [hero, lit]) {
        const k = rects[scenes.findIndex((s) => s.el === el)]?.r;
        if (!el || !k || k.bottom < 0 || k.top > vh) continue;
        el.style.setProperty('--mx', mx.toFixed(4));
        el.style.setProperty('--my', my.toFixed(4));
      }
      for (const [idx, s] of scenes.entries()) {
        const { r, h, pin } = rects[idx];
        // A pinned scene runs while its stage is stuck; a scene that simply flows runs as it passes by.
        const pinned = pin && r.height > h * 1.2;
        // The last screen of a scene that stays under the next one is the hand-off (--x), not part of its story.
        const span = r.height - h - (s.under ? h : 0);
        if (pinned && s.under && r.bottom > -vh && r.top < vh) s.el.style.setProperty('--x', clamp((-r.top - span) / h).toFixed(4));
        if (pinned && s.enter && r.top < vh * 1.2 && r.bottom > 0) s.el.style.setProperty('--n', inOut(clamp(1 - r.top / (vh * 0.85))).toFixed(4));
        if (pinned && r.top < vh * 1.2 && r.bottom > 0) s.el.style.setProperty('--l', clamp(1 - r.top / vh).toFixed(4));
        const goal = pinned ? clamp(-r.top / span) : clamp((vh * 0.85 - r.top) / Math.max(vh * 0.6, r.height));
        const first = s.p < 0;
        const near = r.bottom > -vh && r.top < vh * 2;
        const was = s.p;
        s.p = first || !near ? goal : s.p + (goal - s.p) * 0.13;
        if (Math.abs(goal - s.p) < 0.0004) s.p = goal;
        else moving = true;
        if (s.p === was) continue;
        const p = s.p;
        s.el.style.setProperty('--p', p.toFixed(4));
        for (const { n, w } of s.ins) n.style.setProperty('--o', out(clamp((p - w[0]) / (w[1] - w[0]))).toFixed(3));
        for (const { n, w } of s.wins) {
          n.style.setProperty('--o', clamp((p - w[0]) / (w[1] - w[0])).toFixed(3));
          n.style.setProperty('--q', inOut(clamp((p - w[2]) / (w[3] - w[2]))).toFixed(3));
        }
        if (s.parts.length) {
          const t = clamp((p - 0.06) / 0.86);
          s.el.style.setProperty('--t', t.toFixed(4));
          s.parts.forEach(({ n, w }, i) => {
            n.classList.toggle('is-lit', t > w[0]);
            n.classList.toggle('is-now', t >= w[0] && (t < w[1] || i === s.parts.length - 1));
          });
        }
        if (s.at.length) {
          const t = clamp((p - 0.06) / 0.86);
          const here = s.at.reduce((a, b) => (Math.abs(b.x - t) < Math.abs(a.x - t) ? b : a));
          s.at.forEach((a) => a.n.classList.toggle('is-here', a === here));
        }
        if (s.doors.length) {
          const last = s.doors.length - 1;
          const seg = clamp((p - 0.06) / 0.88) * last;
          const k = Math.min(last, Math.floor(seg));
          const e = k + (k === last ? 0 : inOut(clamp((seg - k - 0.22) / 0.56)));
          s.el.style.setProperty('--e', e.toFixed(4));
          s.doors.forEach((d, i) => d.style.setProperty('--k', (e - i).toFixed(3)));
          s.dots.forEach((d, i) => d.style.setProperty('--f', clamp(e - i + 1).toFixed(3)));
        }
      }
      for (const [i, d] of drift.entries()) {
        const r = drifts[i];
        if (r.bottom > 0 && r.top < vh) d.style.setProperty('--v', clamp((vh - r.top) / (vh + r.height)).toFixed(4));
      }
      home.style.setProperty('--g', g.toFixed(4));
      const hp = scenes[0]?.p ?? 1;
      const now = hp < 0.35 ? 0 : hp < 0.74 ? 1 : g < 0.36 ? 2 : g < 0.82 ? 3 : 4;
      if (now !== sky) { sky = now; names.forEach((n, i) => n.classList.toggle('is-on', i === now)); }
      // The header and the corner sun take night colors over the dark scenes, day colors over paper.
      const tone = (y: number) => {
        const top = tops.findLast(({ r }) => r.top <= y && r.bottom > y)?.el;
        return top && 'scene' in top.dataset && !('day' in top.dataset) ? 'night' : 'day';
      };
      root.dataset.sky = tone(44);
      root.dataset.skyFoot = tone(vh - 40);
      float();
      if (moving) ask();
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; ask(); };
    // Keyboard: focusing a link in a door that is off to the side scrolls the page to that door.
    const onFocus = (e: FocusEvent) => {
      const d = (e.target as HTMLElement).closest<HTMLElement>('[data-door]');
      const el = d?.closest<HTMLElement>('[data-scene]');
      if (!d || !el || still || !(e.target as HTMLElement).matches(':focus-visible')) return;
      toDoor(el, Number(d.dataset.door), 'instant');
    };
    const toDoor = (el: HTMLElement, i: number, behavior: ScrollBehavior) => {
      const n = el.querySelectorAll('[data-door]').length - 1;
      const h = (el.firstElementChild as HTMLElement).offsetHeight;
      scrollTo({ top: el.getBoundingClientRect().top + scrollY + (0.06 + (clamp(i, 0, n) / n) * 0.88) * (el.offsetHeight - 2 * h), behavior });
    };
    // Phones: the doors move sideways, so a sideways swipe turns them too.
    const rail = home.querySelector<HTMLElement>('[data-doors]');
    let sx = 0, sy = 0;
    const onDown = (e: TouchEvent) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
    const onUp = (e: TouchEvent) => {
      if (!rail || still) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      const now = Math.round(Number(rail.style.getPropertyValue('--e') || 0));
      toDoor(rail, now + (dx < 0 ? 1 : -1), 'smooth');
    };
    // A phone's address bar folding away fires resize too; only a real change of width redraws.
    let wide = innerWidth;
    const onResize = () => { if (innerWidth === wide) { ask(); return; } wide = innerWidth; stars(); fit(); scenes.forEach((s) => { s.p = -1; }); ask(); };
    if (still) home.querySelectorAll('.cin-part').forEach((n) => n.classList.add('is-lit', 'is-now'));
    ask();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', onResize);
    addEventListener('pointermove', onMove, { passive: true });
    home.addEventListener('focusin', onFocus);
    rail?.addEventListener('touchstart', onDown, { passive: true });
    rail?.addEventListener('touchend', onUp, { passive: true });
    document.addEventListener('visibilitychange', float);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(wave);
      document.removeEventListener('visibilitychange', float);
      rail?.removeEventListener('touchstart', onDown);
      rail?.removeEventListener('touchend', onUp);
      io.disconnect();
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
