/**
 * Where the pathway material lives, and the permanent redirects from its old addresses.
 *
 * The pathway pages (overview, how it moves, the four stages) describe how a group runs the
 * course, so they sit with the facilitators as "How the group version works". "In plain words"
 * (the offer) is the invitation for anyone and stays public at its old address.
 *
 * Pure and dependency-free: next.config.ts imports it for the redirects, and pages and tests share it.
 */
export const PUBLIC_PATHWAY_SLUG = 'offer';
export const OFFER_HREF = '/course/pathway/offer';
/** How the footer and the ⌘K palette name the offer (F170): the invitation, one tap from anywhere. */
export const OFFER_NAME = { en: 'What following Jesus means', es: 'Qué significa seguir a Jesús', pt: 'O que significa seguir Jesus' };
export const GROUP_PATHWAY_BASE = '/facilitate/pathway';
export const GROUP_PATHWAY_SLUGS = ['overview', 'shape', 'stage0', 'stage1', 'stage2', 'stage3'] as const;
export const GOSPEL_PLAINLY_HREF = '/facilitate/gospel-plainly';

/** The address of a pathway page, by its slug in content/library/encounter/. */
export const pathwayHref = (slug: string) => (slug === PUBLIC_PATHWAY_SLUG ? OFFER_HREF : `${GROUP_PATHWAY_BASE}/${slug}`);

export interface Redirect {
  source: string;
  destination: string;
  permanent: true;
}

/** Old addresses that moved, as Next.js redirects (308, so links and bookmarks keep working). */
export const MOVED: Redirect[] = [
  ...GROUP_PATHWAY_SLUGS.map((slug) => ({ source: `/course/pathway/${slug}`, destination: `${GROUP_PATHWAY_BASE}/${slug}`, permanent: true as const })),
  { source: '/course/pathway', destination: `${GROUP_PATHWAY_BASE}/overview`, permanent: true },
  { source: '/facilitate/pathway', destination: `${GROUP_PATHWAY_BASE}/overview`, permanent: true },
  { source: '/course/gospel-plainly', destination: GOSPEL_PLAINLY_HREF, permanent: true },
  // Retired at launch (Dec 2026): the status, plans and reviewer pages.
  ...['status', 'coming', 'reviewers'].flatMap((slug) =>
    ['', '/es', '/pt'].map((pre) => ({ source: `${pre}/about/${slug}`, destination: `${pre}/about`, permanent: true as const })),
  ),
];

/** Where an old address now lives, or null if it didn't move. */
export function movedTo(path: string): string | null {
  const p = path.split(/[?#]/)[0].replace(/\/+$/, '');
  return MOVED.find((r) => r.source === p)?.destination ?? null;
}
