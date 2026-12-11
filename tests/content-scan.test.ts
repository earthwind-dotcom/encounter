import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

// Defense in depth (F213): the site renders content HTML raw and the CSP still allows inline
// scripts, so no content file may carry a script tag, an inline event handler or a javascript: URL.
const ROOT = path.resolve(__dirname, '../content');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(md|json|html|txt)$/.test(name) ? [p] : [];
  });
}

const RISKY: [string, RegExp][] = [
  ['<script', /<script/i],
  ['an on*= event attribute', /<[a-z][^>]*\son\w+\s*=/i],
  ['a bare on*= attribute', /(^|[\s"'])on[a-z]+\s*=\s*["'`]/im],
  ['javascript:', /javascript\s*:/i],
];

const findRisky = (text: string) => RISKY.filter(([, re]) => re.test(text)).map(([name]) => name);

describe('content scan', () => {
  it('catches the patterns it is meant to', () => {
    expect(findRisky('<SCRIPT>alert(1)</SCRIPT>')).toContain('<script');
    expect(findRisky('<img src=x onerror="alert(1)">')).toContain('an on*= event attribute');
    expect(findRisky('[x](javascript:alert(1))')).toContain('javascript:');
    expect(findRisky('Jesus went on, and the crowd followed. Online = useful.')).toEqual([]);
  });

  it('finds no script, event handler or javascript: URL in any content file', () => {
    const all = files(ROOT);
    expect(all.length).toBeGreaterThan(100);
    const bad = all.flatMap((f) => {
      const hits = findRisky(readFileSync(f, 'utf8'));
      return hits.length ? [`${path.relative(ROOT, f)}: ${hits.join(', ')}`] : [];
    });
    expect(bad).toEqual([]);
  });
});

describe('no leftover merge markers', () => {
  it('globals.css has no conflict markers', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css.split('\n').filter((l) => /^(<{7}|={7}|>{7})( |$)/.test(l))).toEqual([]);
  });
});
