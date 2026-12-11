/**
 * Home-screen icons from the E mark (src/app/icon.svg): 192 and 512 for the web manifest, a
 * full-bleed maskable 512 (the mark inside Android's safe zone), and the 180px apple-icon.
 * Run once after the mark changes: node scripts/build-icons.mts
 */
import sharp from 'sharp';

const MARK = 'M20 16h24v6H27v7h15v6H27v7h17v6H20z';
const svg = (rounded: boolean, scale: number) => {
  const pad = (64 - 64 * scale) / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rounded ? 12 : 0}" fill="#9a4a26"/>` +
      `<g transform="translate(${pad} ${pad}) scale(${scale})"><path d="${MARK}" fill="#f6f3ee"/></g></svg>`,
  );
};
const out = async (file: string, size: number, rounded: boolean, scale: number) =>
  sharp(svg(rounded, scale), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);

await out('public/icons/icon-192.png', 192, true, 1);
await out('public/icons/icon-512.png', 512, true, 1);
await out('public/icons/icon-maskable-512.png', 512, false, 0.8);
await out('src/app/apple-icon.png', 180, false, 0.9);
console.log('icons written');
