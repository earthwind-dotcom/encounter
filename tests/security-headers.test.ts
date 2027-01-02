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

  it('lets the consent form go back to Claude, and nothing else', async () => {
    const rules = await config.headers!();
    const of = (source: string) => rules.filter((r) => r.source === source);
    const csp = (r: (typeof rules)[number]) => r.headers.find((h) => h.key === 'Content-Security-Policy')!.value;
    const strict = csp(of('/:path*')[0]);
    expect(strict).not.toContain('claude');
    for (const source of ['/oauth/:path*', '/signin', '/signup', '/second-step']) {
      const [rule] = of(source);
      expect(csp(rule).replace(/form-action[^;]*/, ''), source).toBe(strict.replace(/form-action[^;]*/, ''));
      expect(csp(rule)).toMatch(/form-action 'self' https:\/\/accounts\.google\.com https:\/\/claude\.ai https:\/\/claude\.com http:\/\/localhost:\* http:\/\/127\.0\.0\.1:\*;/);
      // The sign-in pages relax only while a connection is waiting.
      if (source !== '/oauth/:path*') expect(rule.has).toEqual([{ type: 'cookie', key: 'enc_connect' }]);
    }
    expect(rules.filter((r) => csp2(r)?.includes('claude')).map((r) => r.source)).toEqual(['/oauth/:path*', '/signin', '/signup', '/second-step']);
  });
});

const csp2 = (r: { headers: { key: string; value: string }[] }) => r.headers.find((h) => h.key === 'Content-Security-Policy')?.value;
