/**
 * Which address a request came from, for the brute-force brake. Pure, so it can be unit-tested.
 *
 * The client controls every header it sends, including `X-Forwarded-For`. A proxy that appends
 * (rather than replaces) adds the address it actually saw on the RIGHT, so the leftmost entries
 * are whatever the client made up. Order of trust:
 *
 * 1. `x-real-ip`, which Railway's edge sets to the connecting address.
 * 2. The `trustedHops`-th entry from the right of `x-forwarded-for` (1 = the hop our edge appended).
 * 3. `'local'` (dev, tests, a direct connection).
 *
 * Verify on production with the admin-only `/api/debug/ip` route, which reports which source was
 * used and only the /16 of the result.
 */
export type IpSource = 'x-real-ip' | 'x-forwarded-for' | 'none';

type HeaderBag = { get(name: string): string | null | undefined };

const clean = (v: string | null | undefined) => (v ?? '').trim().slice(0, 64);

export function clientIpWithSource(headers: HeaderBag, trustedHops = 1): { ip: string; source: IpSource } {
  const real = clean(headers.get('x-real-ip'));
  if (real) return { ip: real, source: 'x-real-ip' };
  const hops = (headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const n = Math.max(1, Math.floor(trustedHops));
  if (hops.length > 0) {
    // Fewer hops than we trust means the header can't have come through our edge: take the leftmost
    // we have, which is still the one our edge would have written.
    const ip = clean(hops[Math.max(0, hops.length - n)]);
    if (ip) return { ip, source: 'x-forwarded-for' };
  }
  return { ip: 'local', source: 'none' };
}

export const clientIpFrom = (headers: HeaderBag, trustedHops = 1): string => clientIpWithSource(headers, trustedHops).ip;

/** The /16 of an address (IPv4 `a.b.0.0/16`, IPv6 the first hextet), so a debug view never shows a full IP. */
export function ipPrefix16(ip: string): string {
  const v4 = ip.replace(/^::ffff:/i, '').match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (v4) return `${v4[1]}.${v4[2]}.0.0/16`;
  if (ip.includes(':')) {
    const first = ip.replace(/^\[/, '').split(':')[0] || '0';
    return `${first.toLowerCase()}::/16`;
  }
  return ip === 'local' ? 'local' : 'unknown';
}
