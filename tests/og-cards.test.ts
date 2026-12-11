import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { OG_CACHE, OG_SIZE, OG_TYPE, renderCard, shareCard } from '@/lib/og';
import { getQuestions } from '@/lib/content';

// F199: share cards were ~820 KB PNGs, over WhatsApp's ~300 KB preview limit. They are JPEGs now.
const LIMIT = 150 * 1024;

const longest = getQuestions('en').reduce((a, b) => ((b.title + b.short).length > (a.title + a.short).length ? b : a));
const CARDS = {
  home: { kicker: 'An honest path to meeting Jesus', title: 'You probably think you know who *Jesus* is.', line: 'Real scholarship, in plain words. Your hardest questions welcome.' },
  question: { kicker: 'A hard question, answered straight', title: longest.title, line: longest.short },
};

describe('share cards', () => {
  for (const [name, text] of Object.entries(CARDS)) {
    it(`${name}: a JPEG under 150 KB, 1200x630, with a cache header`, async () => {
      const res = await shareCard(text);
      const buf = Buffer.from(await res.arrayBuffer());
      expect(res.headers.get('content-type')).toBe('image/jpeg');
      expect(res.headers.get('cache-control')).toBe(OG_CACHE);
      expect(buf.subarray(0, 3).toString('hex')).toBe('ffd8ff');
      expect(buf.length).toBeLessThan(LIMIT);
      const { default: sharp } = await import('sharp');
      const meta = await sharp(buf).metadata();
      expect({ width: meta.width, height: meta.height }).toEqual(OG_SIZE);
      // For the PR's before/after: how much the re-encode saves.
      const png = (await (await renderCard(text)).arrayBuffer()).byteLength;
      console.info(`og ${name}: png ${Math.round(png / 1024)} KB -> jpeg ${Math.round(buf.length / 1024)} KB`);
    });
  }

  it('every opengraph-image route declares the JPEG type and uses shareCard', () => {
    const APP = path.resolve(__dirname, '../src/app');
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : d.name === 'opengraph-image.tsx' ? [path.join(dir, d.name)] : []));
    const routes = files(APP);
    expect(routes.length).toBeGreaterThanOrEqual(5);
    expect(OG_TYPE).toBe('image/jpeg');
    for (const f of routes) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).toMatch(/contentType = OG_TYPE/);
      expect(src, f).toMatch(/shareCard\(/);
    }
  });
});
