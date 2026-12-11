import { readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { OG_CACHE, OG_SIZE, OG_TYPE, renderCard, shareCard, type CardText } from '@/lib/og';
import { cardParams, cardText } from '@/lib/og-cards';
import { LANGS } from '@/lib/i18n';

// F199: share cards were ~820 KB PNGs, over WhatsApp's ~300 KB preview limit. They are JPEGs now.
// F229: one card per page and language, at /og/<lang>/<card>.
const LIMIT = 150 * 1024;

/** The longest card of each language: the worst case for size (most text, most edges). */
const longest = (lang: (typeof LANGS)[number]) =>
  cardParams()
    .filter((p) => p.lang === lang)
    .map((p) => cardText(lang, p.card)!)
    .reduce((a, b) => ((b.title + (b.line ?? '')).length > (a.title + (a.line ?? '')).length ? b : a));

const CARDS: Record<string, CardText> = {
  home: { ...cardText('en', ['home'])!, lang: 'en' },
  'home es': { ...cardText('es', ['home'])!, lang: 'es' },
  'home pt': { ...cardText('pt', ['home'])!, lang: 'pt' },
  'longest en': { ...longest('en'), lang: 'en' },
  'longest es': { ...longest('es'), lang: 'es' },
  'longest pt': { ...longest('pt'), lang: 'pt' },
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

  it('no opengraph-image file is left: it cannot see the /es or /pt address, so it would always be English', () => {
    const APP = path.resolve(__dirname, '../src/app');
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(path.join(dir, d.name)) : /^(opengraph|twitter)-image\./.test(d.name) ? [path.join(dir, d.name)] : []));
    expect(files(APP)).toEqual([]);
    expect(OG_TYPE).toBe('image/jpeg');
  });
});
