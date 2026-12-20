import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../next.config';

// F204: the fonts are self-hosted, only the first screen's faces are preloaded, and the hub
// pages' first photo is fetched first.
const root = path.resolve(__dirname, '..');
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');

describe('fonts', () => {
  const css = read('src/app/fonts.css');
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
  const layout = read('src/app/[lang]/layout.tsx');

  it('never fetches from Google at build time', () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? files(path.join(dir, f)) : [path.join(dir, f)]));
    for (const f of files(path.join(root, 'src')).filter((f) => /\.(tsx?|css)$/.test(f))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/from 'next\/font\/google'|url\(https:\/\/fonts\./);
  });

  it('every face swaps, and every file it names exists in public/fonts', () => {
    const web = faces.filter((f) => !/Fallback/.test(f));
    expect(web.length).toBeGreaterThanOrEqual(10);
    for (const f of web) {
      expect(f).toMatch(/font-display:\s*swap/);
      expect(f).toMatch(/unicode-range:/);
      const file = f.match(/url\((\/fonts\/[^)]+)\)/)![1];
      expect(existsSync(path.join(root, 'public', file)), file).toBe(true);
    }
    for (const fam of ['Newsreader', 'Geist', 'IBM Plex Mono']) expect(css).toContain(`font-family: '${fam} Fallback'`);
  });

  it('preloads two files, under 100 KB together, both used by the first screen', () => {
    const list = layout.match(/FONT_PRELOADS = \[([^\]]+)\]/)![1].match(/'[^']+'/g)!.map((s) => s.slice(1, -1));
    expect(list).toEqual(['/fonts/newsreader-latin.woff2', '/fonts/geist-latin.woff2']);
    const bytes = list.reduce((a, f) => a + statSync(path.join(root, 'public', f)).size, 0);
    expect(bytes).toBeLessThan(100 * 1024);
    expect(layout).toMatch(/preload\(href, \{ as: 'font', type: 'font\/woff2', crossOrigin: 'anonymous' \}\)/);
  });

  it('caches the font files for a year', async () => {
    const rules = await config.headers!();
    const fonts = rules.find((r) => r.source === '/fonts/:file');
    expect(fonts?.headers[0].value).toMatch(/max-age=31536000, immutable/);
  });
});

describe('images', () => {
  it('serves AVIF, then WebP, cached for 30 days', () => {
    expect(config.images?.formats).toEqual(['image/avif', 'image/webp']);
    expect(config.images?.minimumCacheTTL).toBe(2592000);
    expect(config.images?.qualities).toEqual([60, 75]);
  });

  it('the first photo on home and /questions is preloaded at high priority', () => {
    expect(read('src/components/photo.tsx')).toMatch(/preload: true, fetchPriority: 'high'/);
    // The home page's first photo is the layered sunrise (concept/cinematic-home).
    expect(read('src/components/cinema/home-cinema.tsx')).toMatch(/src\('arbel-before'\)\} alt="" fetchPriority="high"/);
    expect(read('src/app/[lang]/questions/page.tsx')).toMatch(/<PhotoFrame photo=\{PHOTOS\.questionsPage\} priority/);
    // Next 16 deprecates `priority` on <Image>.
    expect(read('src/components/photo.tsx')).not.toMatch(/<Image[^>]*priority=/);
  });
});
