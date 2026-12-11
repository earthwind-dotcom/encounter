import type { NextConfig } from 'next';
import { MOVED } from './src/lib/routes';

// Baseline hardening for every response.
// Content-Security-Policy: only our own origin. Next.js needs inline scripts/styles for hydration and the
// theme snippet; dev mode also needs eval. Checked by the Security Checkup fleet job (web.csp).
const isDev = process.env.NODE_ENV !== 'production';
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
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

const nextConfig: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  poweredByHeader: false,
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
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
