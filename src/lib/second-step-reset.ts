import type { Db } from './db';

/**
 * The way back in for an admin who has lost both the phone and the recovery codes: someone with access to the server
 * turns the step off for them (scripts/second-step-reset.mts, docs/OPS.md). No page or action can do this. It also signs
 * the person out everywhere and disconnects Claude, and it is written in the activity record. No imports that run: the
 * script loads this file with plain Node.
 */
export async function resetSecondStep(db: Db, email: string): Promise<'reset' | 'not_on' | 'no_account'> {
  return db.tx(async (t) => {
    const [u] = await t.query<{ id: number }>('SELECT id FROM users WHERE email = $1 FOR NO KEY UPDATE', [email.trim().toLowerCase()]);
    if (!u) return 'no_account';
    await t.query('DELETE FROM recovery_codes WHERE user_id = $1', [u.id]);
    if (!(await t.query('DELETE FROM second_steps WHERE user_id = $1 AND secret IS NOT NULL RETURNING 1', [u.id])).length) return 'not_on';
    await t.query('DELETE FROM sessions WHERE user_id = $1', [u.id]);
    await t.query('DELETE FROM oauth_codes WHERE user_id = $1 AND used_at IS NULL', [u.id]);
    await t.query('UPDATE claude_connections SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [u.id]);
    await t.query(`INSERT INTO activity (event, subject_id) VALUES ('second_step_reset', $1)`, [u.id]);
    return 'reset';
  });
}
