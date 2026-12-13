/**
 * Home-screen icons from the E mark (src/app/icon.svg): 192 and 512 for the web manifest, a
 * full-bleed maskable 512 (the mark inside Android's safe zone), and the 180px apple-icon.
 * Run once after the mark changes: node scripts/build-icons.mts
 */
import sharp from 'sharp';

const MARK = 'M27.1 31H33.9Q35.5 31 36.3 30.3Q37 29.6 37.3 27.7Q37.4 27.3 37.6 27.1Q37.7 26.9 38 26.9Q38.6 26.9 38.7 27.6L40.8 35Q40.9 35.4 40.8 35.6Q40.7 35.8 40.4 35.9Q40.1 36 39.9 35.9Q39.6 35.9 39.4 35.6Q38.6 34.3 37.9 33.6Q37.2 33 36.5 32.7Q35.7 32.4 34.5 32.4H27.1ZM18.9 16.4Q18.9 16.1 19.1 16Q19.3 15.8 19.8 15.8H38.4Q39.1 15.8 39.6 15.6Q40.1 15.4 40.5 15.2Q40.9 15 41.3 15Q41.7 15 41.9 15.2Q42.1 15.5 42.3 16.1L44.2 23.5Q44.3 23.8 44.2 24.1Q44.1 24.3 43.8 24.4Q43.5 24.5 43.2 24.4Q42.9 24.3 42.7 23.9Q41.5 21.8 40.6 20.5Q39.6 19.2 38.7 18.5Q37.8 17.8 36.9 17.5Q35.9 17.3 34.8 17.3H29.1V45.1Q29.1 45.9 29.6 46.4Q30 46.8 31 46.8H35.3Q36.8 46.8 38 46.2Q39.3 45.5 40.6 43.8Q41.9 42 43.5 38.6Q43.7 38.2 43.9 38.1Q44.2 38 44.5 38Q44.8 38.1 45 38.3Q45.1 38.6 45 39L42.8 47.8Q42.7 48.5 42.4 48.7Q42.2 49 41.8 49Q41.4 49 41 48.8Q40.6 48.6 40.1 48.4Q39.6 48.3 38.8 48.3H19.8Q19.3 48.3 19.1 48.1Q18.9 47.9 18.9 47.6Q18.9 47.1 19.6 46.9L21.2 46.6Q21.7 46.5 21.9 46.2Q22.2 46 22.2 45.6V18.5Q22.2 18.1 21.9 17.8Q21.7 17.6 21.2 17.5L19.6 17.2Q18.9 17 18.9 16.4Z';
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
