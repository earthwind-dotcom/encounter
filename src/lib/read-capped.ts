/**
 * A request's body as text, or null once it passes `max` bytes. Counted as it arrives, so a huge (or endless) body is
 * dropped at the limit instead of being held in memory first. Content-Length is the sender's word, so it isn't used.
 */
export async function readCapped(request: Request, max: number): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    parts.push(value);
  }
  return Buffer.concat(parts).toString('utf8');
}
