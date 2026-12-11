import { headers } from 'next/headers';
import { getCurrentUser } from '@/lib/session';
import { clientIpWithSource, ipPrefix16 } from '@/lib/client-ip';

export const dynamic = 'force-dynamic';

/**
 * Admin-only check that the brute-force brake sees the real client address on Railway (F206).
 * Returns which header the address came from and only its /16, never full headers or a full IP.
 * Open it in production signed in as an admin: `source` should be `x-real-ip` (or
 * `x-forwarded-for`), and `prefix16` should match your own network, even when you send a forged
 * `X-Forwarded-For: 1.2.3.4` with curl. Everyone else gets a plain 404.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') return new Response('Not found', { status: 404 });
  const h = await headers();
  const { ip, source } = clientIpWithSource(h);
  const xff = (h.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const real = (h.get('x-real-ip') ?? '').trim();
  return Response.json(
    {
      source,
      prefix16: ipPrefix16(ip),
      xffHops: xff.length,
      hasRealIp: !!real,
      // Whether x-real-ip names the same address as the hop our edge appended: true means either is safe.
      realIpMatchesRightmostXff: real !== '' && xff.length > 0 ? real === xff[xff.length - 1] : null,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
