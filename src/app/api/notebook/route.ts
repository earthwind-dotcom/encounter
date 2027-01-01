import type { NextRequest } from 'next/server';
import { saveNote, saveNotebookEntry } from '@/app/actions';
import { MAX_ENTRY } from '@/lib/autosave';
import { readCapped } from '@/lib/read-capped';
import { isSameOrigin } from '@/lib/same-origin';
import { getCurrentUser } from '@/lib/session';

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/**
 * The stable save route for notes and notebook answers. Two callers:
 * - the last save when someone leaves a page mid-sentence (`fetch(..., { keepalive: true })`),
 *   because browsers often cut a server action off while a page unloads;
 * - the fallback when a server action fails, e.g. a tab opened before a deploy whose action ids
 *   no longer exist. This URL never changes between deploys.
 * Same rules as the actions: signed in, your own notebook only. Same-origin JSON only (the session
 * cookie is SameSite=Lax, and JSON needs a CORS preflight). It says why it refused, so the page
 * can tell the person: 401 signed out ("copy your text, then sign in"), 413 too long.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers.get('origin'), req.headers.get('host'), req.headers.get('x-forwarded-host'))) {
    return Response.json({ ok: false }, { status: 403 });
  }
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return Response.json({ ok: false }, { status: 415 });
  if (!(await getCurrentUser())) return Response.json({ ok: false, reason: 'signed_out' }, { status: 401 });
  // Room for the longest entry with every character escaped; what it holds is measured below.
  const text = await readCapped(req, MAX_ENTRY * 6 + 2_000);
  if (text === null) return Response.json({ ok: false, reason: 'too_long', max: MAX_ENTRY }, { status: 413 });
  const data = parse(text) as { kind?: string; studyId?: unknown; field?: unknown; itemKey?: unknown; body?: unknown } | null;
  if (!data || typeof data.body !== 'string') return Response.json({ ok: false }, { status: 400 });
  if (data.body.length > MAX_ENTRY) return Response.json({ ok: false, reason: 'too_long', max: MAX_ENTRY }, { status: 413 });
  let ok = false;
  if (data.kind === 'entry' && typeof data.studyId === 'number' && typeof data.field === 'string') ok = await saveNotebookEntry(data.studyId, data.field, data.body);
  else if (data.kind === 'note' && typeof data.itemKey === 'string') ok = await saveNote(data.itemKey, data.body);
  return Response.json({ ok }, { status: ok ? 200 : 400 });
}
