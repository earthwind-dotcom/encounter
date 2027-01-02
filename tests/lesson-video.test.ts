import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../next.config';
import { Media, MEDIA_ORIGIN as SCHEMA_ORIGIN } from '@/lib/schemas';
import { MEDIA_ORIGIN, isMediaSrc } from '@/lib/media';
import { RATES, UPRIGHT_PHONE, nextRate, pickShape, resumeAt, resumeStorageKey } from '@/components/lms/film-shape';

/**
 * Lesson films play in the site's own player from our own bucket (docs/MEDIA.md), and the privacy
 * page promises two things about it: nothing is asked of the bucket until the reader presses play,
 * and nothing about their account is sent to it. These hold that line in the code: the schema, the
 * one outside address the page may play from, where that address may be written, and how the
 * player and the sign-in cookies are built. scripts/check-video.mts watches it in a real browser.
 */
const ROOT = path.resolve(__dirname, '..');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const files = (dir: string): string[] =>
  readdirSync(path.join(ROOT, dir)).flatMap((f) => {
    const rel = `${dir}/${f}`;
    return statSync(path.join(ROOT, rel)).isDirectory() ? files(rel) : /\.(ts|tsx|css|mts)$/.test(f) ? [rel] : [];
  });

const B = 'https://media.encounter.understaffed.tech/films';
const film = { kind: 'video', src: `${B}/session-01.wide.0a1b2c3d.mp4`, captions: '/media/session-01.en.vtt' };
const tall = { ...film, tall: `${B}/session-01.tall.4e5f6a7b.mp4`, poster: '/media/session-01.jpg', tallPoster: '/media/session-01.tall.jpg' };
const ELSEWHERE = ['https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'https://example.com/a.mp4', '//media.encounter.understaffed.tech/a.mp4', 'http://media.encounter.understaffed.tech/a.mp4', 'https://media.encounter.understaffed.tech.evil.example/a.mp4', 'media/a.mp4'];

describe('a lesson’s media block', () => {
  it('takes a film from our bucket or from this site, with or without a tall cut', () => {
    expect(Media.safeParse(film).success).toBe(true);
    expect(Media.safeParse({ ...film, poster: '/media/session-01.jpg', minutes: 8 }).success).toBe(true);
    expect(Media.safeParse({ ...film, src: '/media/session-01.mp4' }).success).toBe(true);
    expect(Media.safeParse(tall).success).toBe(true);
    expect(Media.safeParse({ kind: 'audio', src: '/media/session-01.en.m4a', minutes: 7 }).success).toBe(true);
    expect(Media.safeParse({ kind: 'audio', src: `${B}/session-01.en.m4a` }).success).toBe(true);
  });
  it('refuses a file kept anywhere else, since the page would not play it', () => {
    for (const src of ELSEWHERE) {
      expect(Media.safeParse({ ...film, src }).success, src).toBe(false);
      expect(Media.safeParse({ ...tall, tall: src }).success, `tall ${src}`).toBe(false);
    }
  });
  it('keeps posters and captions on this site', () => {
    for (const off of [...ELSEWHERE, `${B}/session-01.jpg`]) {
      expect(Media.safeParse({ ...film, poster: off }).success, off).toBe(false);
      expect(Media.safeParse({ ...film, captions: off }).success, off).toBe(false);
      expect(Media.safeParse({ ...tall, tallPoster: off }).success, off).toBe(false);
    }
  });
  it('a video needs captions', () => {
    expect(Media.safeParse({ kind: 'video', src: film.src }).success).toBe(false);
  });
  it('a tall cut is a video’s, and comes with a poster for each shape', () => {
    expect(Media.safeParse({ kind: 'audio', src: '/media/a.m4a', tall: tall.tall }).success).toBe(false);
    expect(Media.safeParse({ ...film, tall: tall.tall }).success).toBe(false);
    expect(Media.safeParse({ ...film, tall: tall.tall, poster: tall.poster }).success).toBe(false);
    expect(Media.safeParse({ ...film, tall: tall.tall, tallPoster: tall.tallPoster }).success).toBe(false);
    expect(Media.safeParse({ ...film, poster: tall.poster, tallPoster: tall.tallPoster }).success).toBe(false);
  });
  it('refuses a key it does not know, such as a film kept on another service', () => {
    expect(Media.safeParse({ ...film, id: 'aqz-KE-bpKQ' }).success).toBe(false);
    expect(Media.safeParse({ kind: 'youtube', id: 'aqz-KE-bpKQ' }).success).toBe(false);
  });
  it('the schema and the page agree on where the bucket is', () => {
    expect(SCHEMA_ORIGIN).toBe(MEDIA_ORIGIN);
    expect(MEDIA_ORIGIN).toBe('https://media.encounter.understaffed.tech');
    for (const src of [film.src, '/media/a.mp4', ...ELSEWHERE]) expect(isMediaSrc(src), src).toBe(Media.safeParse({ ...film, src }).success);
  });
});

describe('which cut a screen gets, and where it picks up', () => {
  it('the tall cut is for a phone held upright, when the film has one', () => {
    expect(pickShape(true, true)).toBe('tall');
    expect(pickShape(true, false)).toBe('wide');
    expect(pickShape(false, true)).toBe('wide');
    expect(pickShape(false, false)).toBe('wide');
  });
  it('the frame, the poster and the file follow the same two conditions', () => {
    // Tailwind's `portrait:` and `max-sm:` (width < 40rem) are this query, written in CSS.
    expect(UPRIGHT_PHONE).toBe('(orientation: portrait) and (width < 40rem)');
    const player = read('src/components/lms/lesson-film.tsx');
    expect(player).toMatch(/tall \? 'portrait:max-sm:aspect-\[9\/16\] portrait:max-sm:max-w-/);
    expect(player).toMatch(/<source media=\{UPRIGHT_PHONE\}/);
    expect(player.match(/matchMedia\(UPRIGHT_PHONE\)/g)).toHaveLength(2);
  });
  it('remembers the place under the wide file, so both cuts share it', () => {
    expect(resumeStorageKey(film.src)).toBe(`lms:pos:${film.src}`);
    expect(read('src/components/lms/lesson-film.tsx')).toMatch(/const key = resumeStorageKey\(src\);/);
  });
  it('picks up only past the opening and before the last moments', () => {
    expect(resumeAt(0, 600)).toBeNull();
    expect(resumeAt(5, 600)).toBeNull();
    expect(resumeAt(6, 600)).toBe(6);
    expect(resumeAt(589, 600)).toBe(589);
    expect(resumeAt(590, 600)).toBeNull();
    expect(resumeAt(40, NaN)).toBeNull();
    expect(resumeAt(40, Infinity)).toBeNull();
  });
  it('the speed button goes round every speed and comes back to 1×', () => {
    let rate = 1;
    const seen = [rate];
    for (let i = 0; i < RATES.length - 1; i++) seen.push((rate = nextRate(rate)));
    expect(seen).toEqual(RATES);
    expect(nextRate(rate)).toBe(1);
  });
});

describe('the page plays from this site and our bucket, and from nowhere else', () => {
  const directives = async (source: string) => {
    const rules = await config.headers!();
    const csp = rules.find((r) => r.source === source)!.headers.find((h) => h.key === 'Content-Security-Policy')!.value;
    return Object.fromEntries(csp.split('; ').map((d) => [d.split(' ')[0], d.split(' ').slice(1)]));
  };
  it('sound and video: this site and the bucket only, on every path', async () => {
    for (const source of ['/:path*', '/oauth/:path*', '/signin', '/signup', '/second-step']) {
      expect((await directives(source))['media-src'], source).toEqual(["'self'", MEDIA_ORIGIN]);
    }
  });
  it('scripts, pictures, styles, fonts, requests and frames: nothing from outside', async () => {
    const d = await directives('/:path*');
    for (const k of ['default-src', 'script-src', 'style-src', 'img-src', 'font-src', 'connect-src']) expect(d[k].join(' '), k).not.toMatch(/https?:/);
    expect(d['frame-src']).toBeUndefined(); // so frames fall to default-src: this site only
    expect(d['default-src']).toEqual(["'self'"]);
  });
});

describe('how the player and the site keep the privacy page’s two promises', () => {
  it('the bucket’s address is written in two files, and no video service’s address in any', () => {
    const src = files('src');
    expect(src.filter((f) => read(f).includes('media.encounter.understaffed.tech')).sort()).toEqual(['src/lib/media.ts', 'src/lib/schemas.ts']);
    expect(src.filter((f) => /youtube|youtu\.be|vimeo|ytimg|googlevideo/i.test(read(f)))).toEqual([]);
  });
  it('nothing is asked of the bucket before play: no preloading, and the file’s address is set only in a press', () => {
    const player = read('src/components/lms/lesson-film.tsx');
    const video = player.match(/<video[\s\S]*?<\/video>/)![0];
    expect(player.match(/<video/g)).toHaveLength(1);
    const tag = video.slice(0, video.indexOf('{captions')); // the <video> tag itself; the captions track below it is a file on this site
    expect(tag).toMatch(/preload="none"/);
    expect(tag).not.toMatch(/\ssrc=|autoPlay|crossOrigin/);
    expect(video).not.toMatch(/<source/);
    expect(video.match(/\ssrc=/g)).toHaveLength(1);
    // The two places a file's address is given to the player: the press on play, and the turn of the phone after it.
    expect(player.match(/\bv\.src = /g)).toHaveLength(2);
    expect(player).toMatch(/const start = \(\) => \{[\s\S]*?v\.src = first === 'tall' && tall \? tall : src;\s*play\(v\);/);
    expect(player).toMatch(/if \(!shape \|\| !tall \|\| !v\) return;/);
    expect(player).not.toMatch(/<iframe|<script|next\/script|fetch\(/);
    expect(read('src/components/lms/lesson-audio.tsx')).toMatch(/<audio[^>]*preload="none"/);
  });
  it('our cookies stay on this site: none is set for the whole domain, so none reaches the bucket', () => {
    const setsCookies = files('src').filter((f) => /cookies\(\)\)?\.set\(|\.cookies\.set\(|jar\.set\(|COOKIE_OPTIONS/.test(read(f)));
    expect(setsCookies.length).toBeGreaterThan(3);
    for (const f of setsCookies) expect(read(f), f).not.toMatch(/\bdomain\s*:/i);
  });
  it('every course’s lesson page shows its lesson’s film', () => {
    for (const route of ['src/app/[lang]/course/[n]/page.tsx', 'src/app/[lang]/study/[n]/page.tsx']) {
      expect(read(route), route).toMatch(/before=\{[\s\S]{0,40}\.media && <LessonTalk media=/);
    }
    expect(read('src/lib/study.ts')).toMatch(/media: data\.media as LessonMedia \| undefined/);
  });
  it('the privacy page names who keeps the films and says both promises, in all three languages', () => {
    const page = read('src/app/[lang]/privacy/page.tsx');
    expect(page).toMatch(/c\('procCloudflare'\)/);
    const block = page.match(/\n  procCloudflare: \{([\s\S]*?)\n  \},/)![1];
    for (const says of [
      /Nothing is asked of Cloudflare until then/,
      /We send it nothing about your account/,
      /Hasta entonces no se le pide nada a Cloudflare/,
      /No le enviamos nada sobre tu cuenta/,
      /Até lá, nada é pedido à Cloudflare/,
      /Não enviamos a ela nada sobre a sua conta/,
    ]) {
      expect(block).toMatch(says);
    }
    expect(page).not.toMatch(/YouTube/);
  });
});
