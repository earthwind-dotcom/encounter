/**
 * The sun you hold (2027-01-01). The sessions are drops on an arch of glass and the sun is the bead on it: dragged, tapped or moved
 * with the arrow keys, and the morning follows (land.tsx reads `dawn` and `at`). When it comes to rest a drop of light falls into
 * the card below. The words change in React (morning.tsx), which hears `sunpick`.
 */
import { Spring, type Group, type Rect, type Shape } from './liquid';

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** The sun rolls to its place once a day, not on every visit. The day is kept on this device only. */
function firstToday() {
  const day = new Date().toDateString();
  try {
    if (localStorage.getItem('enc-sun') === day) return false;
    localStorage.setItem('enc-sun', day);
  } catch {}
  return true;
}

export class Hand {
  private arc: HTMLElement;
  private bead: HTMLElement;
  private glow: HTMLElement;
  private n: number;
  private start: number;
  private states: string[];
  private pos: Spring;
  private press = new Spring(0, 300, 18);
  private fall = new Spring(0, 52, 11.5);
  private falling = false;
  private settled = true;
  private held = false;
  private sel: number;
  private roll: { from: number; to: number; t: number; ms: number } | null = null;
  private foot: Rect = [0, 0, 1, 1];
  private off = new AbortController();
  /** Where the drop landed, for the ripple. */
  onland: (x: number, y: number) => void = () => {};

  constructor(private el: HTMLElement, private wake: (ms?: number) => void, private calm: () => boolean) {
    this.arc = el.querySelector<HTMLElement>('.ld-arc')!;
    this.bead = el.querySelector<HTMLElement>('.ld-bead')!;
    this.glow = el.querySelector<HTMLElement>('.ld-glow')!;
    const marks = [...el.querySelectorAll<HTMLElement>('.ld-marks li')];
    const open = () => marks[this.sel].querySelector('a')!.click();
    this.n = marks.length;
    this.states = marks.map((m) => m.dataset.state ?? 'ahead');
    this.start = this.sel = Number(el.dataset.hand);
    this.pos = new Spring(this.start, 70, 15);
    const on = { signal: this.off.signal };
    let from: [number, number] | null = null;
    this.bead.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      this.held = true;
      from = [e.clientX, e.clientY];
      this.roll = null;
      this.press.to = 1;
      this.bead.setPointerCapture(e.pointerId);
      wake(200);
    }, on);
    this.bead.addEventListener('pointermove', (e) => {
      if (!this.held) return;
      // A finger is never quite still: until it has gone a little way this is a tap.
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 7) return;
      from = null;
      this.pos.snap(this.from(e.clientX, e.clientY));
      this.pick(Math.round(this.pos.x));
      this.settled = false;
      wake(100);
    }, on);
    const up = () => {
      if (!this.held) return;
      this.held = false;
      this.press.to = 0;
      this.pos.to = this.sel;
      wake(200);
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.bead.addEventListener(t, up, on);
    // A tap on the sun opens the session it stands at, as its number would.
    this.bead.addEventListener('click', () => {
      if (from) open();
      from = null;
    }, on);
    this.bead.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') return open();
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3, Home: -99, End: 99 }[e.key];
      if (!d) return;
      e.preventDefault();
      this.go(this.sel + d);
    }, on);
    // A tap on a mark brings the sun there; the card, or a tap on the sun, then opens it. With the keyboard the mark opens its session.
    el.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('li[data-session]');
      if (!li || !e.detail || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const i = marks.indexOf(li);
      if (i === this.sel) return;
      e.preventDefault();
      e.stopPropagation();
      this.go(i);
    }, { ...on, capture: true });
    el.addEventListener('sungo', (e) => this.go((e as CustomEvent<number>).detail), on);
    if (!calm() && scrollY < 200 && firstToday()) {
      this.pos.snap(Math.max(-0.45, this.start - 5));
      this.roll = { from: this.pos.x, to: this.start, t: performance.now() + 120, ms: 1700 };
    }
  }

  private pick(i: number) {
    if (i === this.sel) return;
    this.sel = i;
    this.el.dispatchEvent(new CustomEvent('sunpick', { detail: i }));
  }
  private go(i: number) {
    i = clamp(i, 0, this.n - 1);
    this.roll = null;
    this.settled = false;
    this.pos.to = i;
    if (this.calm()) this.pos.snap(i);
    this.pick(i);
    this.wake(200);
  }
  private from(x: number, y: number) {
    const [cx, cy, rx, ry] = this.foot;
    const a = Math.atan2(Math.max(0, cy - y) / ry, (x - cx) / rx);
    return clamp((1 - a / Math.PI) * this.n - 0.5, 0, this.n - 1);
  }
  private on(p: number): [number, number] {
    const [cx, cy, rx, ry] = this.foot;
    const a = Math.PI * (1 - (p + 0.5) / this.n);
    return [cx + rx * Math.cos(a), cy - ry * Math.sin(a)];
  }
  /** 0 at the first session, 1 at the last. */
  get dawn() { return clamp(this.pos.x / (this.n - 1), 0, 1); }
  get at() { return this.on(this.pos.x); }

  step(h: number, now: number) {
    let busy = false;
    if (this.roll) {
      const u = clamp((now - this.roll.t) / this.roll.ms, 0, 1);
      this.pos.snap(this.roll.from + (this.roll.to - this.roll.from) * smooth(u));
      busy = true;
      if (u >= 1) this.roll = null;
    }
    busy = this.pos.step(h) || busy;
    busy = this.press.step(h) || busy;
    if (!this.held && !this.settled && !this.roll && Math.abs(this.pos.x - this.sel) < 0.06) {
      this.settled = true;
      if (!this.calm()) {
        this.falling = true;
        this.fall.snap(0);
        this.fall.to = 1;
      }
    }
    if (this.falling) busy = this.fall.step(h) || busy;
    return busy;
  }

  /** Keeps the words clear of the numbers, whatever the screen, the name and the reader's text size. */
  fit() {
    const r = this.arc.getBoundingClientRect();
    const h1 = this.arc.querySelector<HTMLElement>('h1')!;
    const lines = [...this.arc.querySelectorAll<HTMLElement>('.ld-now, .ld-state')];
    for (const e of [h1, ...lines]) e.style.fontSize = '';
    this.el.removeAttribute('data-lift');
    /** How wide a line may be whose top is this far up the arc: between the numbers on both sides. */
    const room = (top: number, keep = r.width < 500 ? 20 : 30) => 2 * ((r.width / 2) * Math.sqrt(Math.max(0, 1 - clamp((r.bottom - top + 4) / r.height, 0, 1) ** 2)) - keep);
    for (const e of lines) {
      const a = e.getBoundingClientRect();
      // The last line lies beside the ends of the arc, where the sun is wider than a number.
      const wide = room(a.top + a.height * 0.15, e === lines[1] ? 33 : undefined);
      if (a.width > wide) e.style.fontSize = `${Math.max(12, (parseFloat(getComputedStyle(e).fontSize) * wide) / a.width).toFixed(1)}px`;
    }
    const b = h1.getBoundingClientRect();
    if (b.width <= room(b.top)) return;
    this.el.setAttribute('data-lift', '');
    if (h1.scrollWidth > h1.clientWidth) h1.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(h1).fontSize) * Math.max(0.76, h1.clientWidth / h1.scrollWidth) * 10) / 10}px`;
  }

  /** Reads where the arch is, and puts the bead on it. */
  place() {
    const r = this.arc.getBoundingClientRect();
    this.foot = [r.left + r.width / 2, r.bottom, r.width / 2, r.height];
    const [x, y] = this.at;
    for (const e of [this.bead, this.glow]) {
      e.style.left = `${((x - r.left) / r.width) * 100}%`;
      e.style.top = `${((y - r.top) / r.height) * 100}%`;
    }
  }

  /** The glass: the arch with its drops, the bead last, and the drop of light on its way into the card. */
  groups(card: Shape | undefined, phone: boolean): { under: Group[]; over: Group[]; inCard: Shape[] } {
    const [x, y] = this.at;
    const R = (phone ? 25 : 34) + this.press.x * 3;
    const m = phone ? 12 : 17;
    const marks: Shape[] = this.states.map((s, i) => {
      const [mx, my] = this.on(i);
      const near = Math.max(0, 1 - Math.abs(i - this.pos.x));
      const size = 2 * (m - near * 4);
      return { x: mx, y: my, w: size, h: size, r: 40, steady: s === 'ahead' ? 0.56 : 0.2, signal: s === 'done' || i === this.start ? 0.86 : 0 };
    });
    const ring: Shape = { x, y, w: R * 2, h: R * 2, r: 60, steady: 0.04, clear: 1 };
    let drop: Shape | null = null;
    let f = 0;
    if (this.falling && card) {
      f = clamp(this.fall.x, 0, 1);
      const land = clamp(x, card.x - card.w / 2 + 50, card.x + card.w / 2 - 50);
      const top = card.y - card.h / 2 + 8;
      const y0 = y + R * 0.5;
      const size = phone ? 26 : 34;
      const s = size * (1 - Math.max(0, (f - 0.86) / 0.14) * 0.9);
      drop = { x: x + (land - x) * smooth(f), y: y0 + (top - y0) * Math.pow(f, 1.7), w: s, h: s + Math.min(20, Math.abs(this.fall.v) * 7), r: 40, steady: 0.25, signal: 0.9 };
      if (f >= 0.985) {
        this.falling = false;
        this.onland(land, top);
      }
    }
    const [cx, cy, rx, ry] = this.foot;
    return {
      under: [
        { join: phone ? 16 : 22, rim: 13, bend: 1.6, frost: 5, arch: [cx, cy, rx, ry, phone ? 2.5 : 3.5], shapes: [...marks, ring, ...(drop && f < 0.24 ? [drop] : [])] },
      ],
      over: [
        ...(drop && f >= 0.24 && f < 0.72 ? [{ join: 8, rim: 14, bend: 1.5, frost: 4, shapes: [drop] }] : []),
        { join: 8, rim: 13, bend: 1.2, frost: 0, lens: [x, y, 1.25], tint: [1, 0.955, 0.8], shapes: [{ x, y, w: R * 2 - 12, h: R * 2 - 12, r: 60, steady: 0.86, clear: 1 }] },
      ],
      inCard: drop && f >= 0.72 ? [drop] : [],
    };
  }
  destroy() { this.off.abort(); }
}
