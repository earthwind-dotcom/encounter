/**
 * A lesson video that plays from YouTube (./lesson-youtube.tsx). One place for the addresses, so
 * the player, the content schema (src/lib/schemas.ts) and the page's Content-Security-Policy
 * (next.config.ts) can't drift apart.
 */

/** The 11 characters after `watch?v=` in a YouTube address. */
export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * YouTube's "privacy-enhanced" player. The only address a frame on this site may come from, and
 * only after the reader presses play.
 */
export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';

/**
 * The player's address, asked for when the reader presses play.
 *
 * - `autoplay`: the press was the reader's "play" (a phone may still ask for a second tap).
 * - `rel=0`: what YouTube suggests at the end comes from the same channel.
 * - `playsinline`: on a phone it plays in the lesson, and full screen is the reader's choice.
 * - `hl`, `cc_lang_pref`: the player's own words and its subtitles in the page's language.
 * - `cc_load_policy=1` (when `subtitles`): subtitles on from the start, for a film in another
 *   language than the page.
 */
export function youtubeEmbedUrl(id: string, lang: string, subtitles = false): string {
  if (!YOUTUBE_ID.test(id)) throw new Error(`not a YouTube video id: ${id}`);
  const q = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1', hl: lang, cc_lang_pref: lang });
  if (subtitles) q.set('cc_load_policy', '1');
  return `${YOUTUBE_EMBED_ORIGIN}/embed/${id}?${q}`;
}

/** The same film on youtube.com, for a reader who would sooner watch it there. */
export function youtubeWatchUrl(id: string): string {
  if (!YOUTUBE_ID.test(id)) throw new Error(`not a YouTube video id: ${id}`);
  return `https://www.youtube.com/watch?v=${id}`;
}
