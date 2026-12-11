/**
 * The "Before dawn" dark theme (critic panel F144). Dark is defined twice in globals.css (once for
 * "match my device" under prefers-color-scheme, once for the theme switch), so the two blocks must
 * stay identical. Every text token must also pass WCAG AA (4.5:1) on every surface it can sit on:
 * the paper, frosted glass over the night sky, and the brightest point of the ember horizon, bare.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf8');

function block(re: RegExp): Record<string, string> {
  const m = css.match(re);
  if (!m) throw new Error(`block not found: ${re}`);
  const out: Record<string, string> = {};
  for (const d of m[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) out[d[1]] = d[2].trim();
  return out;
}
const lightTokens = block(/\n:root \{\n([\s\S]*?)\n\}/);
const deviceDark = block(/@media \(prefers-color-scheme: dark\) \{\n {2}:root:not\(\[data-theme="light"\]\) \{\n([\s\S]*?)\n {2}\}\n\}/);
const switchDark = block(/\n:root\[data-theme="dark"\] \{\n([\s\S]*?)\n\}/);

type RGBA = [number, number, number, number];
function color(v: string): RGBA {
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as RGBA;
  const rgb = v.match(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/);
  if (rgb) return [+rgb[1], +rgb[2], +rgb[3], +rgb[4]];
  throw new Error(`not a color: ${v}`);
}
const over = (top: RGBA, under: RGBA): RGBA => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as RGBA;
const lum = ([r, g, b]: RGBA) => {
  const ch = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const contrast = (a: RGBA, b: RGBA) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('Before dawn: the dark theme', () => {
  it('defines dark once, twice: device preference and the theme switch carry the same tokens', () => {
    expect(Object.keys(deviceDark).length).toBeGreaterThan(30);
    expect(switchDark).toEqual(deviceDark);
  });

  it('redefines every color token the light theme has', () => {
    const structural = new Set(['radius', 'radius-sm', 'margin-w', 'margin-gap', 'measure', 'ease', 'serif', 'sans', 'mono', 'blur']);
    const missing = Object.keys(lightTokens).filter((k) => !structural.has(k) && !(k in deviceDark));
    expect(missing).toEqual([]);
  });

  it('is a night sky, not an inverted page: indigo base, ember horizon, stronger grain, dimmed photographs', () => {
    const [r, , b] = color(deviceDark['dawn-base']);
    expect(b).toBeGreaterThan(r); // indigo, not brown-black
    expect(deviceDark['dawn-sky']).toMatch(/linear-gradient/);
    expect(lightTokens['dawn-sky']).toBe('none');
    expect(+deviceDark.grain).toBeGreaterThan(+lightTokens.grain);
    expect(deviceDark['photo-filter']).toMatch(/brightness\(0\.\d+\)/);
    expect(lightTokens['photo-filter']).toBe('none');
    expect(color(deviceDark['glass-border'])[3]).toBeGreaterThanOrEqual(0.12);
    expect(deviceDark['shadow-glass']).toMatch(/0 1px 0 rgb\([^)]*\/ 0\.1\d?\) inset/);
  });

  const t = deviceDark;
  const base = color(t['dawn-base']);
  // The brightest backdrop a word can sit on: the ember orb at full strength plus the horizon's last stop.
  const skyStops = [...t['dawn-sky'].matchAll(/rgb\([^)]+\)/g)].map((m) => color(m[0]));
  const horizon = over(skyStops[skyStops.length - 1], over(color(t['dawn-3']), base));
  const surfaces: Record<string, RGBA> = {
    paper: color(t.paper),
    'paper-2': color(t['paper-2']),
    'glass on the night': over(color(t.glass), base),
    'glass on the horizon': over(color(t.glass), horizon),
    'glass-strong on the horizon': over(color(t['glass-strong']), horizon),
    'the bare horizon': horizon,
  };
  const text = ['ink', 'ink-soft', 'faint', 'accent', 'accent-ink', 'gold', 'ok', 'danger', 'c-consensus', 'c-majority', 'c-debated', 'c-ours', 'c-rejected'];

  for (const token of text) {
    it(`--${token} passes AA on every dark surface`, () => {
      const fails = Object.entries(surfaces)
        .map(([name, bg]) => [name, contrast(color(t[token]), bg)] as const)
        .filter(([, r]) => r < 4.5)
        .map(([name, r]) => `${name} ${r.toFixed(2)}`);
      expect(fails).toEqual([]);
    });
  }

  it('the first light carries its own label: text on the accent passes AA', () => {
    expect(contrast(color(t['on-accent']), color(t.accent))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps hierarchy: ink is brighter than ink-soft, which is brighter than faint', () => {
    expect(lum(color(t.ink))).toBeGreaterThan(lum(color(t['ink-soft'])));
    expect(lum(color(t['ink-soft']))).toBeGreaterThan(lum(color(t.faint)));
  });
});
