/**
 * Where the lesson films are kept (docs/MEDIA.md): a Cloudflare R2 bucket, `encounter-media`, that
 * answers at this address. Pure, so next.config.ts can read it for the Content-Security-Policy;
 * src/lib/schemas.ts keeps its own copy (it imports nothing) and tests/lesson-video.test.ts holds
 * the two together.
 */
export const MEDIA_ORIGIN = 'https://media.encounter.understaffed.tech';

/** A path on this site: one leading slash. */
export const isSitePath = (s: string) => /^\/(?!\/)/.test(s);

/**
 * A film or talk file's address: on this site (/media/...) or in the bucket. The page's policy
 * (`media-src`) lets nothing else play, so nothing else is accepted in a lesson's frontmatter.
 */
export const isMediaSrc = (s: string) => isSitePath(s) || s.startsWith(`${MEDIA_ORIGIN}/`);
