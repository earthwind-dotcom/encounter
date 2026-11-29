/**
 * Whether a browser request came from this site: the Origin header's host matches the host the
 * request was sent to (behind a proxy, the forwarded host). A missing Origin is refused.
 */
export function isSameOrigin(origin: string | null, host: string | null, forwardedHost?: string | null): boolean {
  if (!origin || !host) return false;
  let o: URL;
  try {
    o = new URL(origin);
  } catch {
    return false;
  }
  const hosts = [host, ...(forwardedHost ? forwardedHost.split(',').map((h) => h.trim()) : [])];
  return hosts.includes(o.host);
}
