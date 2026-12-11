import type { Instrumentation } from 'next';

/**
 * Server error alerts: every error Next captures on the server is logged as one
 * `[encounter:error]` JSON line and emailed to ALERT_EMAILS (fallback ADMIN_EMAILS) at most
 * once per digest per hour. See src/lib/error-alerts.ts and docs/OPS.md.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  try {
    const { reportRequestError } = await import('@/lib/error-alerts');
    await reportRequestError(err, { path: request.path, method: request.method }, context);
  } catch (e) {
    // An alert that fails must never turn into a second error.
    console.error('[encounter:error] alert failed', e instanceof Error ? e.message : e);
  }
};
