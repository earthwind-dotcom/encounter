/**
 * Put a lesson's film in the bucket and print the block for the lesson's frontmatter (docs/MEDIA.md).
 *
 *   npm run film:upload -- session-01 --wide ~/films/session-01-wide.mp4 --tall ~/films/session-01-tall.mp4
 *   npm run film:upload -- session-01.es --wide ~/films/session-01-es.mp4          (no tall cut)
 *   add --dry to check the files and print the block without uploading
 *
 * Before anything is sent it checks each file is one a phone will play and can start at once:
 * H.264 picture, AAC sound, 4:2:0 colour, the right shape (16:9 wide, 9:16 tall), its index at the
 * front ("fast start"), and that the tall cut is as long as the wide one, since they share a place
 * and a captions file.
 *
 * A film's name in the bucket carries a fingerprint of the file (films/session-01.wide.3fa9c1d2.mp4).
 * So a file is never changed in place, browsers may keep it for a year, and a new export is a new
 * name: upload it, paste the new block, and the old file can be deleted from the bucket later.
 *
 * Needs ffprobe (brew install ffmpeg) and a Cloudflare sign-in on this machine (npx wrangler login).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { MEDIA_ORIGIN } from '../src/lib/media.ts';

const BUCKET = 'encounter-media';
/** Wrangler sends a file in one piece, and stops at 315 MB. */
const MAX_MB = 300;
const args = process.argv.slice(2);
const flag = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const name = args[0];
const wide = flag('wide');
const tall = flag('tall');
const dry = args.includes('--dry');
const stop = (why: string): never => { console.error(`film:upload: ${why}`); process.exit(1); };
if (!name || !/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(name) || !wide) stop('usage: npm run film:upload -- <name> --wide <file.mp4> [--tall <file.mp4>] [--dry]\n  <name> is the lesson, in small letters: session-01, lesson-07, session-01.es');

interface Probe { codec: string; width: number; height: number; pix: string; audio: string; seconds: number }
function probe(file: string): Probe {
  let out: { streams: { codec_type: string; codec_name: string; width?: number; height?: number; pix_fmt?: string }[]; format: { duration: string } };
  try {
    out = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,pix_fmt:format=duration', '-of', 'json', file], { encoding: 'utf8' }));
  } catch (e) {
    return stop(`could not read ${file} with ffprobe (${(e as Error).message.split('\n')[0]})`);
  }
  const v = out.streams.find((s) => s.codec_type === 'video');
  const a = out.streams.find((s) => s.codec_type === 'audio');
  return { codec: v?.codec_name ?? 'none', width: v?.width ?? 0, height: v?.height ?? 0, pix: v?.pix_fmt ?? '', audio: a?.codec_name ?? 'none', seconds: Number(out.format.duration) };
}

/** True when the file's index (moov) comes before its picture and sound (mdat), so it can start before it has all arrived. */
function fastStart(file: string): boolean {
  const fd = openSync(file, 'r');
  try {
    const head = Buffer.alloc(16);
    const size = statSync(file).size;
    for (let at = 0; at + 8 <= size; ) {
      readSync(fd, head, 0, 16, at);
      const type = head.toString('latin1', 4, 8);
      if (type === 'moov') return true;
      if (type === 'mdat') return false;
      const len = head.readUInt32BE(0);
      const box = len === 1 ? Number(head.readBigUInt64BE(8)) : len;
      if (box < 8) return false;
      at += box;
    }
    return false;
  } finally {
    closeSync(fd);
  }
}

function check(file: string, shape: 'wide' | 'tall'): Probe & { file: string; key: string; bytes: number } {
  const bytes = statSync(file, { throwIfNoEntry: false })?.size ?? stop(`${file} is not there`);
  const p = probe(file);
  const want = shape === 'wide' ? 16 / 9 : 9 / 16;
  const problems = [
    p.codec !== 'h264' && `the picture is ${p.codec}, not H.264`,
    p.pix !== 'yuv420p' && `the colour format is ${p.pix || 'unknown'}, not yuv420p (some phones show a black picture)`,
    p.audio !== 'aac' && `the sound is ${p.audio}, not AAC`,
    Math.abs(p.width / p.height - want) > 0.01 && `it is ${p.width} by ${p.height}, not ${shape === 'wide' ? '16:9' : '9:16'}`,
    !fastStart(file) && 'its index is at the end, so it cannot start until the whole file has arrived: export with "fast start", or ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4',
    bytes > MAX_MB * 1e6 && `it is ${Math.round(bytes / 1e6)} MB, over the ${MAX_MB} MB this upload can send: export at a lower bitrate (720p at about 1.5 Mbps is 11 MB a minute)`,
  ].filter(Boolean);
  if (problems.length) stop(`${file} (${shape}):\n  ${problems.join('\n  ')}`);
  const print = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
  return { ...p, file, bytes, key: `films/${name}.${shape}.${print}.mp4` };
}

const cuts = [check(wide!, 'wide'), ...(tall ? [check(tall, 'tall')] : [])];
if (cuts[1] && Math.abs(cuts[0].seconds - cuts[1].seconds) > 0.5) stop(`the tall cut is ${cuts[1].seconds.toFixed(1)}s and the wide one ${cuts[0].seconds.toFixed(1)}s. A lesson's tall cut is the same film, the same length; a shorter cut for Reels is not attached to a lesson.`);

for (const cut of cuts) {
  const address = `${MEDIA_ORIGIN}/${cut.key}`;
  const there = async () => { const r = await fetch(address, { method: 'HEAD' }); return { r, same: r.status === 200 && Number(r.headers.get('content-length')) === cut.bytes }; };
  if (dry) { console.log(`would upload ${cut.file} (${Math.round(cut.bytes / 1e6)} MB, ${cut.width}x${cut.height}) to ${address}`); continue; }
  if ((await there()).same) { console.log(`already in the bucket: ${address}`); continue; }
  console.log(`uploading ${cut.file} (${Math.round(cut.bytes / 1e6)} MB) ...`);
  try {
    execFileSync('npx', ['--yes', 'wrangler@4', 'r2', 'object', 'put', `${BUCKET}/${cut.key}`, '--file', cut.file, '--content-type', 'video/mp4', '--cache-control', 'public, max-age=31536000, immutable', '--remote'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
  } catch {
    stop(`the upload of ${cut.file} failed. If it says you are not signed in: npx wrangler login`);
  }
  const { r, same } = await there();
  if (!same) stop(`uploaded, but ${address} answers ${r.status} with ${r.headers.get('content-length')} bytes, expected ${cut.bytes}`);
  if (!r.headers.get('content-type')?.startsWith('video/') || r.headers.get('accept-ranges') !== 'bytes') stop(`${address} is not served as video a player can skip through`);
  if (r.headers.get('set-cookie')) stop(`the bucket set a cookie with ${address}; the privacy page says it gets nothing to know a reader by. Check the Cloudflare zone's bot settings.`);
  console.log(`in the bucket: ${address}`);
}

const [lesson, lang = 'en'] = name!.split('.');
console.log(`
${dry ? 'Nothing was uploaded (--dry). ' : ''}Put the posters and captions in public/media/, then paste this into the lesson's frontmatter:

media:
  kind: video
  src: ${MEDIA_ORIGIN}/${cuts[0].key}${cuts[1] ? `\n  tall: ${MEDIA_ORIGIN}/${cuts[1].key}` : ''}
  poster: /media/${lesson}.jpg${cuts[1] ? `\n  tallPoster: /media/${lesson}.tall.jpg` : ''}
  captions: /media/${lesson}.${lang}.vtt
  minutes: ${Math.max(1, Math.round(cuts[0].seconds / 60))}

Then: npm run check:content, and npm run check:video with the site running (docs/MEDIA.md).`);
