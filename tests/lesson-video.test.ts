import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../next.config';
import { Media, YOUTUBE_ID as SCHEMA_ID } from '@/lib/schemas';
import { outlineMedia } from '@/lib/content';
import { MEDIA_COPY } from '@/lib/media-copy';
import { YOUTUBE_EMBED_ORIGIN, YOUTUBE_ID, youtubeEmbedUrl, youtubeWatchUrl } from '@/components/lms/youtube';

/**
 * Lesson films play from YouTube (docs/MEDIA.md), and the promise on the privacy page is that
 * nothing loads from YouTube until the reader presses play. These hold that line in the code:
 * the schema, the one address a frame may come from, and where YouTube's addresses may be written.
 * scripts/check-video.mts watches the same promise in a real browser.
 */
const ROOT = path.resolve(__dirname, '..');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const ID = 'aqz-KE-bpKQ';

describe('a lesson’s media block', () => {
  it('takes a YouTube film by its id', () => {
    expect(Media.safeParse({ kind: 'youtube', id: ID }).success).toBe(true);
    expect(Media.safeParse({ kind: 'youtube', id: ID, poster: '/media/session-01.jpg', minutes: 8, subtitles: true }).success).toBe(true);
  });
  it('refuses a missing or malformed id, and a whole address in its place', () => {
    for (const id of [undefined, '', 'short', `${ID}x`, `https://youtu.be/${ID}`, `https://www.youtube.com/watch?v=${ID}`]) {
      expect(Media.safeParse({ kind: 'youtube', id }).success, String(id)).toBe(false);
    }
    expect(Media.safeParse({ kind: 'youtube', id: ID, src: `https://www.youtube.com/watch?v=${ID}` }).success).toBe(false);
  });
  it('keeps the poster on this site, so no picture comes from YouTube before play', () => {
    for (const poster of [`https://i.ytimg.com/vi/${ID}/maxresdefault.jpg`, `//i.ytimg.com/vi/${ID}/hqdefault.jpg`, 'media/session-01.jpg']) {
      expect(Media.safeParse({ kind: 'youtube', id: ID, poster }).success, poster).toBe(false);
    }
  });
  it('keeps a YouTube film’s captions on YouTube, and a hosted video’s beside it', () => {
    expect(Media.safeParse({ kind: 'youtube', id: ID, captions: '/media/a.vtt' }).success).toBe(false);
    expect(Media.safeParse({ kind: 'video', src: '/media/a.mp4' }).success).toBe(false);
    expect(Media.safeParse({ kind: 'video', src: '/media/a.mp4', captions: '/media/a.vtt' }).success).toBe(true);
    expect(Media.safeParse({ kind: 'audio', src: '/media/a.m4a' }).success).toBe(true);
  });
  it('refuses a hosted talk with no file, or with a YouTube film’s fields', () => {
    expect(Media.safeParse({ kind: 'audio' }).success).toBe(false);
    expect(Media.safeParse({ kind: 'audio', src: '/media/a.m4a', id: ID }).success).toBe(false);
    expect(Media.safeParse({ kind: 'audio', src: '/media/a.m4a', subtitles: true }).success).toBe(false);
  });
  it('shows a play mark in the outline for any film, headphones for audio', () => {
    expect(outlineMedia({ kind: 'youtube', id: ID })).toBe('video');
    expect(outlineMedia({ kind: 'video', src: '/media/a.mp4', captions: '/media/a.vtt' })).toBe('video');
    expect(outlineMedia({ kind: 'audio', src: '/media/a.m4a' })).toBe('audio');
    expect(outlineMedia(undefined)).toBeUndefined();
  });
});

describe('the YouTube player’s address', () => {
  it('is the privacy-enhanced player, in the page’s language', () => {
    const u = new URL(youtubeEmbedUrl(ID, 'es'));
    expect(u.origin).toBe('https://www.youtube-nocookie.com');
    expect(u.origin).toBe(YOUTUBE_EMBED_ORIGIN);
    expect(u.pathname).toBe(`/embed/${ID}`);
    expect(Object.fromEntries(u.searchParams)).toEqual({ autoplay: '1', rel: '0', playsinline: '1', hl: 'es', cc_lang_pref: 'es' });
  });
  it('turns subtitles on from the start only when the lesson asks', () => {
    expect(new URL(youtubeEmbedUrl(ID, 'pt', true)).searchParams.get('cc_load_policy')).toBe('1');
    expect(new URL(youtubeEmbedUrl(ID, 'pt')).searchParams.has('cc_load_policy')).toBe(false);
  });
  it('never builds an address from something that is not an id', () => {
    for (const bad of ['', '../x', `${ID}?autoplay=1`, `${ID}/../../watch`, 'javascript:alert(1)']) {
      expect(() => youtubeEmbedUrl(bad, 'en'), bad).toThrow();
      expect(() => youtubeWatchUrl(bad), bad).toThrow();
    }
    expect(youtubeWatchUrl(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
  });
  it('is checked the same way by the content schema', () => {
    expect(SCHEMA_ID.source).toBe(YOUTUBE_ID.source);
    expect(SCHEMA_ID.flags).toBe(YOUTUBE_ID.flags);
  });
});

describe('the page lets in YouTube’s player, and nothing else of YouTube’s', () => {
  const directives = async (source: string) => {
    const rules = await config.headers!();
    const csp = rules.find((r) => r.source === source)!.headers.find((h) => h.key === 'Content-Security-Policy')!.value;
    return Object.fromEntries(csp.split('; ').map((d) => [d.split(' ')[0], d.split(' ').slice(1)]));
  };
  it('frames: this site and the privacy-enhanced player only, on every path', async () => {
    for (const source of ['/:path*', '/oauth/:path*', '/signin', '/signup']) {
      expect((await directives(source))['frame-src'], source).toEqual(["'self'", 'https://www.youtube-nocookie.com']);
    }
  });
  it('scripts, pictures, styles, fonts and requests: no address of YouTube’s or Google’s', async () => {
    const d = await directives('/:path*');
    for (const k of ['default-src', 'script-src', 'style-src', 'img-src', 'font-src', 'connect-src']) {
      expect(d[k].join(' '), k).not.toMatch(/youtube|ytimg|google|gstatic|doubleclick|https?:/);
    }
    expect(d['media-src']).toBeUndefined();
  });
});

describe('where YouTube’s addresses may be written', () => {
  const files = (dir: string): string[] =>
    readdirSync(path.join(ROOT, dir)).flatMap((f) => {
      const rel = `${dir}/${f}`;
      return statSync(path.join(ROOT, rel)).isDirectory() ? files(rel) : /\.(ts|tsx|css|mts)$/.test(f) ? [rel] : [];
    });
  it('only in src/components/lms/youtube.ts', () => {
    const hosts = /youtube\.com|youtube-nocookie\.com|youtu\.be|ytimg\.com|googlevideo\.com|iframe_api/;
    const found = files('src').filter((f) => hosts.test(read(f)));
    expect(found).toEqual(['src/components/lms/youtube.ts']);
  });
  it('the player is one frame, built from that file, behind the play button', () => {
    const src = read('src/components/lms/lesson-youtube.tsx');
    expect(src.match(/<iframe/g)).toHaveLength(1);
    expect(src).toMatch(/\{playing \? \(\s*<iframe[\s\S]*?src=\{youtubeEmbedUrl\(id, lang, subtitles\)\}/);
    expect(src).toMatch(/referrerPolicy="strict-origin-when-cross-origin"/);
    expect(src).not.toMatch(/<script|next\/script|useEffect\(\(\) => \{\s*setPlaying/);
    expect(src).toMatch(/useState\(false\)/);
  });
  it('every course’s lesson page shows its lesson’s film', () => {
    for (const route of ['src/app/[lang]/course/[n]/page.tsx', 'src/app/[lang]/study/[n]/page.tsx']) {
      expect(read(route), route).toMatch(/before=\{[\s\S]{0,40}\.media && <LessonTalk media=/);
    }
    expect(read('src/lib/study.ts')).toMatch(/media: data\.media as LessonMedia \| undefined/);
  });
});

describe('what readers are told', () => {
  const PAGE = read('src/app/[lang]/privacy/page.tsx');
  it('the privacy page names YouTube, and says nothing loads before play, in all three languages', () => {
    expect(PAGE).toMatch(/c\('procYouTube'\)/);
    const block = PAGE.match(/\n  procYouTube: \{([\s\S]*?)\n  \},/)![1];
    for (const says of [/Nothing loads from YouTube until you press play/, /Nada se carga desde YouTube hasta que presionas reproducir/, /Nada é carregado do YouTube até você apertar o play/]) {
      expect(block).toMatch(says);
    }
    for (const says of [/which Google owns/, /que es de Google/, /que é do Google/]) expect(block).toMatch(says);
  });
  it('"nobody else" allows for a video the reader chooses to play', () => {
    const none = PAGE.match(/\n  procNone: \{([\s\S]*?)\n  \},/)![1];
    for (const says of [/Apart from a video you choose to play/, /Salvo un video que tú decidas reproducir/, /Fora um vídeo que você escolha reproduzir/]) expect(none).toMatch(says);
    expect(PAGE).not.toMatch(/Nobody else\. No analytics/);
  });
  it('the line under the film says the same, in all three languages', () => {
    expect(MEDIA_COPY.notice.en).toMatch(/Nothing loads from YouTube until you press play/);
    expect(MEDIA_COPY.notice.es).toMatch(/Nada se carga desde YouTube hasta que presiones reproducir/);
    expect(MEDIA_COPY.notice.pt).toMatch(/Nada é carregado do YouTube até você apertar o play/);
  });
});
