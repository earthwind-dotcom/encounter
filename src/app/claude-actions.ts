'use server';

import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { UNDO_PROBLEM } from '@/lib/claude-copy';
import { callTool, TOOLS } from '@/lib/connector/server';

/** The Claude page (src/app/[lang]/facilitate/claude). Admins only, each on their own connections and changes. */
const PAGE = '/facilitate/claude';

export async function disconnectClaudeAction(form: FormData) {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return;
  await (await getDb()).query('UPDATE claude_connections SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL', [Number(form.get('id')) || 0, user.id]);
  revalidatePath(PAGE);
}

/** The same undo Claude has, from a button. */
export async function undoClaudeChangeAction(_: { error?: string } | undefined, form: FormData): Promise<{ error?: string } | undefined> {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') return { error: pick(UNDO_PROBLEM.unknown, await getLang()) };
  const out = await callTool(TOOLS.find((t) => t.name === 'undo_change')!, { change: Number(form.get('change')) || 0 }, user);
  if (out.isError) {
    const { code } = JSON.parse(out.content[0].text) as { code?: keyof typeof UNDO_PROBLEM };
    return { error: pick(UNDO_PROBLEM[code ?? 'failed'], await getLang()) };
  }
  revalidatePath(PAGE);
}
