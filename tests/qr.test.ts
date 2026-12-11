import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { qrMatrix, qrSvgPath } from '@/lib/qr';

/** Draw the modules as pixels (with a quiet zone) and read them back with an independent decoder. */
function decode(matrix: boolean[][], scale = 4, quiet = 4): string | null {
  const n = matrix.length + quiet * 2;
  const w = n * scale;
  const px = new Uint8ClampedArray(w * w * 4).fill(255);
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i = (((y + quiet) * scale + dy) * w + (x + quiet) * scale + dx) * 4;
          px[i] = px[i + 1] = px[i + 2] = 0;
        }
      }
    }),
  );
  return jsQR(px, w, w)?.data ?? null;
}

describe('qr encoder', () => {
  const samples = [
    'A',
    'https://encounter.understaffed.tech/join/ABC234',
    'http://localhost:3000/join/K7MNPQ',
    'https://encounter.understaffed.tech/join/ABC234?src=table',
    'Más allá: ¿quién es Jesús? Uma pergunta honesta.',
    'x'.repeat(100),
    'https://example.com/' + 'y'.repeat(180),
  ];
  for (const s of samples) {
    it(`round-trips ${s.length} bytes`, () => {
      const m = qrMatrix(s);
      expect(m.length % 4).toBe(1); // 17 + 4 * version
      expect(decode(m)).toBe(s);
    });
  }

  it('picks the smallest version that fits', () => {
    expect(qrMatrix('A').length).toBe(21);
    expect(qrMatrix('https://encounter.understaffed.tech/join/ABC234').length).toBe(33); // 47 bytes: version 4 (version 3 at M holds 42)
  });

  it('refuses text past version 10', () => {
    expect(() => qrMatrix('z'.repeat(300))).toThrow();
  });

  it('draws the dark modules as one path inside the quiet zone', () => {
    const m = qrMatrix('https://encounter.understaffed.tech/join/ABC234');
    const d = qrSvgPath(m);
    expect(d.startsWith('M4 4h7v1h-7z')).toBe(true); // the top-left finder's first row
    const darkCount = m.flat().filter(Boolean).length;
    const drawn = [...d.matchAll(/h(\d+)v1/g)].reduce((s, x) => s + Number(x[1]), 0);
    expect(drawn).toBe(darkCount);
  });
});
