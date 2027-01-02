import type { Db } from './db';

/**
 * The record of who did what (CONTROLS.md, control 11): sign-ins, and what admins do with other people's accounts.
 * Account numbers only: who, what, whom, when. Never a name, an email, a network address or anything typed. The
 * database refuses the app's attempts to change a row, or to delete one before its year is up (migration 20). Whoever
 * runs the database could still take that guard off. What is read through Claude is in Claude's own log (`claude_calls`).
 *
 * A row keeps its bare numbers after an account is deleted, on purpose: otherwise deleting an account would also wipe
 * the trace of what was done to it or with it. Numbers are never given out twice, and with the account gone nothing
 * here says whose it was.
 */
export const ACTIVITY = [
  'sign_in_password',
  'sign_in_google',
  'sign_in_refused',
  'password_reset', // a new password by link, which signs them out everywhere
  'google_connected',
  'google_disconnected',
  'account_deleted',
  'role_learner',
  'role_facilitator',
  'role_admin',
  'admin_by_settings', // a new account whose email the server's settings name as an admin: nobody to name as doing it
  'reset_link_made',
  'learner_opened',
  'talk_opened',
  'activity_opened',
  // the second sign-in step for admins (second-step.ts)
  'second_step_passed',
  'second_step_refused',
  'recovery_code_used',
  'second_step_on',
  'second_step_off',
  'recovery_codes_made',
  'second_step_reset', // from the server, for someone who lost their phone and codes: nobody to name as doing it
] as const;
export type Activity = (typeof ACTIVITY)[number];

/** An account's number, or null when there is nobody to name (a refused sign-in with an unknown email). */
type Who = number | null;

/**
 * Writes a row, and throws if it can't. For what an admin changes: inside the same transaction as the change, so
 * neither happens without the other.
 */
export async function writeActivity(db: Db, event: Activity, actor: Who, subject: Who = null): Promise<void> {
  await db.query('INSERT INTO activity (event, actor_id, subject_id) VALUES ($1, $2, $3)', [event, actor, subject]);
}

const quietly = async (event: Activity, work: () => Promise<unknown>) => {
  try {
    await work();
  } catch (e) {
    console.error('[activity] not written:', event, e instanceof Error ? e.message : e);
  }
};

/** The same, and never throws. For a person's own sign-in and account, which a record must not get in the way of. */
export const noteActivity = (db: Db, event: Activity, actor: Who, subject: Who = null) => quietly(event, () => writeActivity(db, event, actor, subject));

/** An admin opened a page about other people. Opening it again within ten minutes is the same visit. Never throws. */
export const noteOpened = (db: Db, event: Extract<Activity, `${string}_opened`>, actor: number, subject: Who = null) =>
  quietly(event, () =>
    db.query(
      `INSERT INTO activity (event, actor_id, subject_id) SELECT $1::text, $2::integer, $3::integer
        WHERE NOT EXISTS (SELECT 1 FROM activity WHERE event = $1::text AND actor_id = $2::integer AND subject_id IS NOT DISTINCT FROM $3::integer AND created_at > now() - interval '10 minutes')`,
      [event, actor, subject],
    ),
  );

/** What the page can be narrowed to. */
export const ACTIVITY_KINDS = {
  signins: ['sign_in_password', 'sign_in_google', 'password_reset', 'google_connected', 'google_disconnected', 'account_deleted', 'second_step_passed', 'recovery_code_used', 'second_step_on', 'second_step_off', 'recovery_codes_made', 'second_step_reset'],
  refused: ['sign_in_refused', 'second_step_refused'],
  admins: ['role_learner', 'role_facilitator', 'role_admin', 'admin_by_settings', 'reset_link_made', 'learner_opened', 'talk_opened', 'activity_opened'],
} as const satisfies Record<string, readonly Activity[]>;
export type ActivityKind = keyof typeof ACTIVITY_KINDS;
export const isActivityKind = (v: unknown): v is ActivityKind => typeof v === 'string' && Object.hasOwn(ACTIVITY_KINDS, v);

export interface ActivityRow {
  id: number;
  event: Activity;
  actor_id: Who;
  subject_id: Who;
  created_at: Date;
  /** Read from the account as it is now; null once it has been deleted. Never stored here. */
  actor: string | null;
  subject: string | null;
}
export const ACTIVITY_PER_PAGE = 50;

/** Newest first. Callers check that the reader is an admin. */
export async function listActivity(db: Db, { kind, before }: { kind?: ActivityKind; before?: number } = {}): Promise<{ rows: ActivityRow[]; next: number | null }> {
  const rows = await db.query<ActivityRow>(
    `SELECT a.id, a.event, a.actor_id, a.subject_id, a.created_at, x.name AS actor, y.name AS subject
       FROM activity a LEFT JOIN users x ON x.id = a.actor_id LEFT JOIN users y ON y.id = a.subject_id
      WHERE ($1::text IS NULL OR a.event = ANY(string_to_array($1::text, ','))) AND ($2::integer IS NULL OR a.id < $2::integer)
      ORDER BY a.id DESC LIMIT $3`,
    [kind ? ACTIVITY_KINDS[kind].join(',') : null, before ?? null, ACTIVITY_PER_PAGE + 1],
  );
  const page = rows.slice(0, ACTIVITY_PER_PAGE);
  return { rows: page, next: rows.length > ACTIVITY_PER_PAGE ? page[page.length - 1].id : null };
}

/** Rows go after a year (the privacy page says so). Run by `maybePurge` in auth.ts, at least once a day. */
export async function purgeActivity(db: Db): Promise<number> {
  return (await db.query(`DELETE FROM activity WHERE created_at < now() - interval '1 year' RETURNING id`)).length;
}
