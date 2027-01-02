import type { NextConfig } from 'next';
import { CALLBACK_CSP } from './src/lib/connector/oauth';
import { PENDING_COOKIE } from './src/lib/connector/pending-cookie';
import { MOVED } from './src/lib/routes';
import { MEDIA_ORIGIN } from './src/lib/media';

// Baseline hardening for every response.
// Content-Security-Policy: only our own origin. Next.js needs inline scripts/styles for hydration and the
// theme snippet; dev mode also needs eval. Checked by the Security Checkup fleet job (web.csp).
// One address beside our own, for sound and video only: the bucket the lesson films are kept in
// (src/lib/media.ts, docs/MEDIA.md). It is ours, it serves files and nothing else, and it is asked
// for one only when a reader presses play. No script, picture, frame or request goes off the site;
// tests/lesson-video.test.ts holds that line.
const isDev = process.env.NODE_ENV !== 'production';
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  `media-src 'self' ${MEDIA_ORIGIN}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  // A page we open (or that opens us) can't reach back into this window. Google sign-in is a full
  // redirect, not a popup, so it is unaffected.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

// Connecting Claude (docs/CLAUDE-CONNECTOR.md): the consent form ends with a redirect back to Claude, and Claude may
// open it in a popup it needs to hear back from.
const connectHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy.replace('https://accounts.google.com', `https://accounts.google.com ${CALLBACK_CSP}`) },
  { key: 'Cross-Origin-Opener-Policy', value: 'unsafe-none' },
];

const nextConfig: NextConfig = {
  // AVIF first (about 20 to 30 percent smaller than WebP for these photos), WebP for browsers
  // without it; optimized photos stay cached for 30 days instead of 4 hours (F204). Quality 60 is
  // for the short banner strips (the /questions and course-path photos), 75 for everything else.
  images: { formats: ['image/avif', 'image/webp'], minimumCacheTTL: 2592000, qualities: [60, 75] },
  serverExternalPackages: ['@electric-sql/pglite'],
  poweredByHeader: false,
  // A cached public page (src/lib/public-cache.ts) is fresh for an hour; after that a cache may
  // serve the old copy while Next renders the next one, for at most a day (stale-while-revalidate).
  expireTime: 86400,
  // Every page lives under src/app/[lang]/, so a path that matches nothing has no layout above
  // it: src/app/global-not-found.tsx draws that 404 in full on the server.
  experimental: { globalNotFound: true },
  devIndicators: { position: 'bottom-right' },
  // Version skew: a tab opened before a deploy holds the old build's server action ids, so its
  // autosave could never succeed again. With a deployment id, Next sees the mismatch on the next
  // navigation and does a full reload onto the new build (node_modules/next/dist/docs/01-app/
  // 03-api-reference/05-config/01-next-config-js/deploymentId.md). Railway sets both variables at
  // build time; the notes also fall back to the stable /api/notebook route (src/lib/autosave.ts).
  deploymentId: process.env.RAILWAY_DEPLOYMENT_ID || process.env.RAILWAY_GIT_COMMIT_SHA || undefined,
  // Pages that moved keep their old addresses working (see src/lib/routes.ts).
  async redirects() {
    return MOVED;
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/oauth/:path*', headers: connectHeaders },
      // Signing in moves on to the consent page without a new document, so the sign-in page's policy is the one that
      // counts there. Only while a connection is waiting; every other visit keeps the strict one.
      ...['/signin', '/signup', '/second-step'].map((source) => ({ source, has: [{ type: 'cookie' as const, key: PENDING_COOKIE }], headers: connectHeaders })),
      // Self-hosted fonts (src/app/fonts.css): a file is never changed in place, so cache it for a year.
      { source: '/fonts/:file', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Share cards (/og/<lang>/<card>, src/lib/og.tsx): unfurlers refetch often (F199); a day, then
      // a week of stale-while-revalidate, so a retitled page's card catches up within a day.
      { source: '/og/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
  },
};

export default nextConfig;
