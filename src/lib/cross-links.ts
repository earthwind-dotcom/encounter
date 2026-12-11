/**
 * Sessions and Hard Questions point at each other: a question's `sessions:` frontmatter lists
 * the course sessions where it comes up, and /course/[n] shows the inverse. A question with no
 * session must say why in `sessionsOptOut:`, so the link never goes missing by accident.
 */
export function questionSessionProblems(
  q: { slug: string; sessions: unknown; sessionsOptOut?: string },
  validSessions: ReadonlySet<number>,
): string[] {
  const out: string[] = [];
  const list = Array.isArray(q.sessions) ? q.sessions : null;
  if (!list) return [`${q.slug}: sessions must be a list`];
  if (list.length === 0 && !q.sessionsOptOut?.trim()) out.push(`${q.slug}: no session, and no sessionsOptOut reason`);
  if (list.length > 0 && q.sessionsOptOut) out.push(`${q.slug}: has sessions and an opt-out; pick one`);
  for (const n of list) if (!validSessions.has(n as number)) out.push(`${q.slug}: session ${String(n)} doesn't exist`);
  if (new Set(list).size !== list.length) out.push(`${q.slug}: a session is listed twice`);
  return out;
}
