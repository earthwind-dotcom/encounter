// Prints the keyframes in src/app/cinema-home.css that cannot be written by hand: pairs of an outer
// scale and its exact inverse (a rounded wrapper that grows while what is inside it holds still), and
// curves that follow the ease-in-out cubic the old script used.
//
//   node scripts/cinema-keyframes.mjs      then paste over the block marked "generated" in the CSS
//
// Why pairs: a full-screen clip-path or border-radius that changes every frame is painted every
// frame. A wrapper with a fixed radius and overflow hidden, scaled by the compositor, is not. The
// wrapper is 8% wider and 4% taller than the stage, so at full size its round corners are outside
// the stage, which cuts them off square.
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
const n = (v) => String(+v.toFixed(4));
const pct = (t) => `${+(t * 100).toFixed(2)}%`;
const OX = 1.08, OY = 1.04; // the wrapper's size over the stage's
const out = [];
const block = (name, stops, css) => out.push(`  @keyframes ${name} { ${stops.map((t) => `${pct(t)} { ${css(t)} }`).join(' ')} }`);

// A scene that opens like a window (course, full day). c runs 1 (inset 7% from the top, --sd / 2 from
// each side) to 0 (open) along the ease-in-out curve; in the last fifth the corners are pushed out.
const T = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const win = (t) => { const c = 1 - inOut(t), push = smooth(1 - c / 0.2); return { c, kx: (1 + (OX - 1) * push) / OX, sy: ((1 - 0.07 * c) * (1 + (OY - 1) * push)) / OY }; };
block('ce-open', T, (t) => { const w = win(t); return `transform: scale(calc((1 - var(--sd) * ${n(w.c)}) * ${n(w.kx)}), ${n(w.sy)});`; });
block('ce-open-in', T, (t) => { const w = win(t); return `transform: scale(calc(1 / ((1 - var(--sd) * ${n(w.c)}) * ${n(w.kx)})), ${n(1 / w.sy)});`; });

// A scene that arrives with round shoulders (the doors, the codex): full width all the way, squared off as it docks.
const C = [0, 0.6, 0.7, 0.8, 0.9, 1];
const cap = (t) => { const push = smooth((t - 0.6) / 0.4); return [(1 + (OX - 1) * push) / OX, (1 + (OY - 1) * push) / OY]; };
block('ce-cap', C, (t) => { const [x, y] = cap(t); return `transform: scale(${n(x)}, ${n(y)});`; });
block('ce-cap-in', C, (t) => { const [x, y] = cap(t); return `transform: scale(${n(1 / x)}, ${n(1 / y)});`; });

// The codex page: a frame 10% larger than the stage that opens from an inset of 14% / 16%, as it always
// did until the last quarter, when its corners are pushed out of sight.
const F = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.8125, 0.875, 0.9375, 1];
const frame = (t) => { const c = 1 - t, push = 1 + 0.1 * smooth(1 - c / 0.25); return [((1 - 0.32 * c) * push) / 1.1, ((1 - 0.28 * c) * push) / 1.1]; };
block('cs-frame', F, (t) => { const [x, y] = frame(t); return `transform: scale(${n(x)}, ${n(y)});`; });
block('cs-frame-in', F, (t) => { const [x, y] = frame(t); return `transform: scale(${n(1 / x)}, ${n(1 / y)});`; });

// A door: one animation, arriving over its first 35.9% and leaving over its last 35.9% (a door's two turns
// are each 0.56 of a step long and one step apart, whatever the number of doors). Its words fade at one and a
// half times the speed the door moves: gone by two thirds of the way out. --in and --out are 1, or 0 on the
// first door (which never arrives) and the last (which never leaves).
const TURN = 0.56 / 1.56;
const D = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.5632, 1];
const gone = (t) => Math.max(0, 1 - 1.5 * inOut(t));
const fade = (v, side) => (v === 1 ? 'opacity: 1;' : `opacity: max(${n(v)}, 1 - var(--${side}));`);
const words = [
  ...D.map((t) => 1 - t).reverse().map((t) => [t * TURN, fade(gone(1 - t), 'in')]),
  ...D.map((t) => [1 - TURN + t * TURN, fade(gone(t), 'out')]),
];
out.push(`  @keyframes cs-doorin { ${words.map(([t, css]) => `${pct(t)} { ${css} }`).join(' ')} }`);

console.log(out.join('\n'));
