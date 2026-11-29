import type { NextRequest } from 'next/server';
import { saveNote, saveNotebookEntry } from '@/app/actions';
import { isSameOrigin } from '@/lib/same-origin';

/**
 * The last save when someone leaves a page mid-sentence. Browsers often cut a server action off
 * while a page unloads, so the notebook and page notes send their final text here with
 * `fetch(..., { keepalive: true })`. Same rules as the actions: signed in, your own notebook only.
 * Same-origin JSON only (the session cookie is SameSite=Lax, and JSON needs a CORS preflight).
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers.get('origin'), req.headers.get('host'), req.headers.get('x-forwarded-host'))) {
    return Response.json({ ok: false }, { status: 403 });
  }
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return Response.json({ ok: false }, { status: 415 });
  const data = (await req.json().catch(() => null)) as { kind?: string; studyId?: unknown; field?: unknown; itemKey?: unknown; body?: unknown } | null;
  if (!data || typeof data.body !== 'string') return Response.json({ ok: false }, { status: 400 });
  let ok = false;
  if (data.kind === 'entry' && typeof data.studyId === 'number' && typeof data.field === 'string') ok = await saveNotebookEntry(data.studyId, data.field, data.body);
  else if (data.kind === 'note' && typeof data.itemKey === 'string') ok = await saveNote(data.itemKey, data.body);
  return Response.json({ ok }, { status: ok ? 200 : 400 });
}
