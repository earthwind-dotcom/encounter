import { describe, expect, it } from 'vitest';
import config from '../next.config';

// Regression guard: every response carries the hardening headers, including a CSP that keeps
// scripts, frames and plugins to our own origin. The Security Checkup fleet job checks the live site too.
describe('security headers', () => {
  it('sends a strict Content-Security-Policy on every path', async () => {
    const rules = await config.headers!();
    const all = rules.find((r) => r.source === '/:path*');
    expect(all).toBeDefined();
    const csp = all!.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    for (const d of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "connect-src 'self'"]) {
      expect(csp).toContain(d);
    }
    expect(csp).not.toMatch(/\*(?!\.)/); // no wildcard sources
    const keys = all!.headers.map((h) => h.key);
    for (const k of ['X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Strict-Transport-Security']) {
      expect(keys).toContain(k);
    }
  });
});
