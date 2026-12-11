import { describe, expect, it, vi } from 'vitest';
import { alertRecipients, createErrorAlerter, errorDigest, safePath } from '@/lib/error-alerts';
import type { Email } from '@/lib/email';

const req = { path: '/study/lesson-1?token=secret-reset-token', method: 'GET' };
const ctx = { routerKind: 'App Router', routePath: '/study/[slug]', routeType: 'render', renderSource: 'server-rendering' };
const boom = () => Object.assign(new Error('relation "notes" does not exist'), { digest: '123456789' });

function setup(start = 1_000_000) {
  let t = start;
  const sent: Email[] = [];
  const send = vi.fn(async (e: Email) => {
    sent.push(e);
    return { sent: true };
  });
  const report = createErrorAlerter({ send, now: () => t, recipients: () => ['irwin@example.com'], log: () => {} });
  return { report, send, sent, advance: (ms: number) => (t += ms) };
}

describe('error alerts (onRequestError)', () => {
  it('two identical errors within an hour send one email', async () => {
    const { report, send } = setup();
    await report(boom(), req, ctx);
    await report(boom(), req, ctx);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('the same digest alerts again after an hour, a different digest alerts at once', async () => {
    const { report, send, advance } = setup();
    await report(boom(), req, ctx);
    advance(59 * 60 * 1000);
    await report(boom(), req, ctx);
    expect(send).toHaveBeenCalledTimes(1);
    await report(Object.assign(new Error('other'), { digest: '999' }), req, ctx);
    expect(send).toHaveBeenCalledTimes(2);
    advance(2 * 60 * 1000);
    await report(boom(), req, ctx);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('never includes the query string, cookies or the request body', async () => {
    const { report, sent } = setup();
    const withHeaders = { ...req, headers: { cookie: 'enc_session=abc' }, body: 'password=hunter2' };
    await report(boom(), withHeaders, ctx);
    const all = sent[0].subject + sent[0].text;
    expect(all).toContain('/study/lesson-1');
    expect(all).toContain('123456789');
    expect(all).not.toContain('secret-reset-token');
    expect(all).not.toContain('enc_session');
    expect(all).not.toContain('hunter2');
  });

  it('digests: uses Next digest, else a stable hash per route and message', () => {
    expect(errorDigest(boom())).toBe('123456789');
    const a = errorDigest(new Error('x'), { routePath: '/a' });
    expect(a).toBe(errorDigest(new Error('x'), { routePath: '/a' }));
    expect(a).not.toBe(errorDigest(new Error('x'), { routePath: '/b' }));
    expect(safePath('/reset?token=t#x')).toBe('/reset');
  });

  it('sends to ALERT_EMAILS, falling back to ADMIN_EMAILS; nothing when neither is set', async () => {
    expect(alertRecipients({ ALERT_EMAILS: 'a@x.com, b@x.com', ADMIN_EMAILS: 'c@x.com' })).toEqual(['a@x.com', 'b@x.com']);
    expect(alertRecipients({ ADMIN_EMAILS: 'c@x.com' })).toEqual(['c@x.com']);
    const send = vi.fn(async () => ({ sent: true }));
    const report = createErrorAlerter({ send, recipients: () => [], log: () => {} });
    await report(boom(), req, ctx);
    expect(send).not.toHaveBeenCalled();
  });

  it('logs one [encounter:error] JSON line for every error, even when not emailing', async () => {
    const lines: string[] = [];
    const report = createErrorAlerter({ send: async () => ({ sent: true }), recipients: () => ['a@x.com'], log: (l) => lines.push(l) });
    await report(boom(), req, ctx);
    await report(boom(), req, ctx);
    expect(lines).toHaveLength(2);
    const parsed = JSON.parse(lines[0].replace('[encounter:error] ', ''));
    expect(parsed).toMatchObject({ tag: 'encounter:error', digest: '123456789', path: '/study/lesson-1', routeType: 'render' });
  });
});
