import { createHash } from 'node:crypto';
import { sendEmail, siteUrl, type Email } from '@/lib/email';

/**
 * Server error alerts (F219). Next calls `onRequestError` in src/instrumentation.ts for every
 * error it captures on the server; this turns each one into a JSON log line and, at most once
 * per error digest per hour, an email to ALERT_EMAILS (or ADMIN_EMAILS when that is unset).
 *
 * Privacy: the alert carries only the error's name and first line, the digest, the method, the
 * path WITHOUT its query string or the key in a reset or group link, and Next's route context.
 * Never request headers, cookies or bodies.
 */

export interface RequestInfo {
  path: string;
  method: string;
}
export interface RequestContext {
  routerKind?: string;
  routePath?: string;
  routeType?: string;
  renderSource?: string;
}

export interface ErrorAlerterOptions {
  send?: (email: Email) => Promise<{ sent: boolean }>;
  now?: () => number;
  windowMs?: number;
  recipients?: () => string[];
  log?: (line: string) => void;
}

const HOUR = 60 * 60 * 1000;
const MAX_TRACKED = 500;

export function alertRecipients(env: Record<string, string | undefined> = process.env): string[] {
  const list = (v?: string) =>
    (v ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  const alerts = list(env.ALERT_EMAILS);
  return alerts.length ? alerts : list(env.ADMIN_EMAILS);
}

/** The path a person asked for, minus the query string and fragment, and minus the key in a reset or group link. */
export const safePath = (path: string) => (path || '/').split(/[?#]/)[0].replace(/(\/(?:reset|join)\/)[^/]+/gi, '$1[hidden]').slice(0, 300);

/** The digest Next attaches to the error, or a stable hash of what the error was and where. */
export function errorDigest(err: unknown, context: RequestContext = {}): string {
  if (typeof err === 'object' && err !== null && 'digest' in err && (err as { digest?: unknown }).digest) {
    return String((err as { digest: unknown }).digest);
  }
  const e = err instanceof Error ? `${err.name}:${err.message}` : String(err);
  return 'h' + createHash('sha256').update(`${context.routePath ?? ''}|${e}`).digest('hex').slice(0, 12);
}

const summary = (err: unknown) => {
  const raw = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  return raw.split('\n')[0].slice(0, 200);
};

export function createErrorAlerter(opts: ErrorAlerterOptions = {}) {
  const send = opts.send ?? sendEmail;
  const now = opts.now ?? Date.now;
  const windowMs = opts.windowMs ?? HOUR;
  const recipients = opts.recipients ?? (() => alertRecipients());
  const log = opts.log ?? ((line: string) => console.error(line));
  const lastSent = new Map<string, number>();

  return async function report(err: unknown, request: RequestInfo, context: RequestContext = {}): Promise<{ digest: string; emailed: number }> {
    const digest = errorDigest(err, context);
    const path = safePath(request.path);
    const fields = {
      tag: 'encounter:error',
      digest,
      error: summary(err),
      method: request.method,
      path,
      routePath: context.routePath,
      routeType: context.routeType,
      renderSource: context.renderSource,
    };
    log(`[encounter:error] ${JSON.stringify(fields)}`);

    const t = now();
    const prev = lastSent.get(digest);
    if (prev !== undefined && t - prev < windowMs) return { digest, emailed: 0 };
    const to = recipients();
    if (!to.length) return { digest, emailed: 0 };
    lastSent.set(digest, t);
    if (lastSent.size > MAX_TRACKED) {
      for (const [k, v] of lastSent) if (t - v >= windowMs) lastSent.delete(k);
    }

    const text = [
      `A server error happened on ${siteUrl().replace(/^https?:\/\//, '')}.`,
      [
        `Error: ${fields.error}`,
        `Digest: ${digest}`,
        `Request: ${request.method} ${path}`,
        `Route: ${context.routePath ?? 'unknown'} (${context.routeType ?? 'unknown'}${context.renderSource ? `, ${context.renderSource}` : ''})`,
      ].join('\n'),
      `Search the Railway logs for the digest to see the full error. Repeats of this digest are not emailed again for an hour.`,
    ].join('\n\n');
    let emailed = 0;
    for (const addr of to) {
      const r = await send({ to: addr, subject: `[Encounter] Server error ${digest} on ${path}`, text });
      if (r.sent) emailed++;
    }
    return { digest, emailed };
  };
}

let shared: ReturnType<typeof createErrorAlerter> | null = null;
export const reportRequestError = (err: unknown, request: RequestInfo, context: RequestContext) => (shared ??= createErrorAlerter())(err, request, context);
