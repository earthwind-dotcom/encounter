import { qrMatrix, qrSvgPath } from '@/lib/qr';

/**
 * A QR code drawn on the server as SVG: no outside service sees the link, and it prints sharply.
 * Always dark on white with a four-module quiet zone, whatever the theme, so phones can read it.
 */
export function QrCode({ value, label, className = '' }: { value: string; label: string; className?: string }) {
  const m = qrMatrix(value);
  const n = m.length + 8;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label} className={`qr-code ${className}`} shapeRendering="crispEdges" data-qr-value={value}>
      <rect width={n} height={n} fill="#fff" />
      <path d={qrSvgPath(m)} fill="#111" />
    </svg>
  );
}
