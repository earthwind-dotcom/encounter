import { createHash, randomBytes } from 'node:crypto';
import { writeActivity } from './activity';
import { getSessionUser, verifyPassword } from './auth';
import { endConnections } from './connector/oauth';
import type { Db } from './db';
import { hashRecovery, matchCode, newRecoveryCode, newSecret, provedWithin, readTyped, RECENT_MINUTES, RECOVERY_CODES, seal, SETUP_MINUTES, stepHref, stepKey, STEPPED, unseal } from './second-step';

/** The second sign-in step in the database (migration 21). The rules are in second-step.ts. */
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** The account behind a live session, held until the transaction ends. The account first, then its session: the order a password reset goes in. */
async function hold(t: Db, token: string): Promise<number | null> {
  const [s] = await t.query<{ user_id: number }>('SELECT user_id FROM sessions WHERE id = $1 AND expires_at > now()', [sha256(token)]);
  if (!s) return null;
  await t.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [s.user_id]);
  return s.user_id;
}

/** The session goes on under a new key, so a copy of the old one is worth nothing. Null if it ended meanwhile. */
export async function renew(t: Db, token: string, stepped: boolean): Promise<string | null> {
  const next = randomBytes(32).toString('base64url');
  const done = await t.query(
    'UPDATE sessions SET id = $2, proved_at = now(), stepped_at = CASE WHEN $3::boolean THEN now() ELSE stepped_at END WHERE id = $1 AND expires_at > now() RETURNING 1',
    [sha256(token), sha256(next), stepped],
  );
  return done.length ? next : null;
}

/** Has this person just signed in, or said again who they are? */
export async function provedRecently(db: Db, token: string | undefined, minutes = RECENT_MINUTES): Promise<boolean> {
  if (!token) return false;
  const [r] = await db.query<{ ok: boolean }>(
    `SELECT ${provedWithin('$2')} AS ok FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1 AND s.expires_at > now()`,
    [sha256(token), minutes],
  );
  return r?.ok === true;
}

/** Where a new sign-in goes: on to `next`, or to the second step first. */
export async function afterSignIn(db: Db, token: string, next: string): Promise<string> {
  const user = await getSessionUser(db, token);
  return user?.step ? stepHref(user.step, next) : next;
}

export interface StepStatus { on: boolean; since: Date | null; codesLeft: number }
export async function stepStatus(db: Db, userId: number): Promise<StepStatus> {
  const [r] = await db.query<{ since: Date | null; left: number }>(
    `SELECT x.set_up_at AS since, (SELECT count(*)::int FROM recovery_codes c WHERE c.user_id = x.user_id AND c.used_at IS NULL) AS left
       FROM second_steps x WHERE x.user_id = $1 AND x.secret IS NOT NULL`,
    [userId],
  );
  return { on: !!r, since: r?.since ?? null, codesLeft: r?.left ?? 0 };
}

export type Entered =
  | { ok: true; token: string; userId: number; recovery: boolean }
  /** `locked`, `unavailable` and `off` (this account has no second step) were not even checked. */
  | { ok: false; why: 'wrong' | 'locked' | 'unavailable' | 'off' | 'signed_out'; userId: number | null };

/**
 * Checks a code from the app, or a recovery code, and makes this session an admin's. One at a time for each account, so
 * a code can't be used twice however it is sent. Five wrong app codes stop them for 15 minutes, and twenty in a day for
 * a day, wherever they come from. Recovery codes are too long to guess and keep working then, so nobody can be kept out.
 */
export async function enterCode(db: Db, token: string, typed: unknown, now = Date.now()): Promise<Entered> {
  const read = readTyped(typed);
  return db.tx(async (t): Promise<Entered> => {
    const userId = await hold(t, token);
    if (userId === null) return { ok: false, why: 'signed_out', userId };
    const no = (why: 'wrong' | 'locked' | 'unavailable' | 'off' | 'signed_out'): Entered => ({ ok: false, why, userId });
    const [row] = await t.query<{ secret: string; last_counter: number; recovery_salt: string; locked: boolean }>(
      `SELECT secret, last_counter, recovery_salt, COALESCE(locked_until > now(), false) AS locked FROM second_steps WHERE user_id = $1 AND secret IS NOT NULL FOR UPDATE`,
      [userId],
    );
    if (!row) return no('off');
    if (!read) return no('wrong');

    if ('recovery' in read) {
      const used = await t.query('UPDATE recovery_codes SET used_at = now() WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL RETURNING 1', [userId, await hashRecovery(read.recovery, row.recovery_salt)]);
      if (!used.length) return no('wrong');
    } else {
      if (row.locked) return no('locked');
      const key = stepKey();
      const secret = key && unseal(key, userId, row.secret);
      if (!secret) return no('unavailable');
      const counter = matchCode(secret, read.app, row.last_counter, now);
      if (counter === null) {
        const [{ misses }] = await t.query<{ misses: number }>(
          `UPDATE second_steps SET misses = CASE WHEN misses_from > now() - interval '1 day' THEN misses + 1 ELSE 1 END,
                  misses_from = CASE WHEN misses_from > now() - interval '1 day' THEN misses_from ELSE now() END
            WHERE user_id = $1 RETURNING misses`,
          [userId],
        );
        if (misses % 5 === 0) await t.query(`UPDATE second_steps SET locked_until = now() + $2::integer * interval '1 minute' WHERE user_id = $1`, [userId, misses >= 20 ? 1440 : 15]);
        return no('wrong');
      }
      await t.query('UPDATE second_steps SET last_counter = $2, misses = 0, misses_from = NULL, locked_until = NULL WHERE user_id = $1', [userId, counter]);
    }
    const next = await renew(t, token, true);
    return next ? { ok: true, token: next, userId, recovery: 'recovery' in read } : no('signed_out');
  });
}

/** "Is it you?" for someone without the second step: their password again. */
export async function enterPassword(db: Db, token: string, password: string): Promise<Entered> {
  return db.tx(async (t): Promise<Entered> => {
    const userId = await hold(t, token);
    if (userId === null) return { ok: false, why: 'signed_out', userId };
    const [u] = await t.query<{ password_hash: string | null }>('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (!u?.password_hash || !(await verifyPassword(password, u.password_hash))) return { ok: false, why: 'wrong', userId };
    const next = await renew(t, token, false);
    return next ? { ok: true, token: next, userId, recovery: false } : { ok: false, why: 'signed_out', userId };
  });
}

// ---------- setting it up, and changing it ----------

/** A new secret, waiting for its first code. One already in use keeps working until then. False without the server's key. */
export async function startSetup(db: Db, userId: number): Promise<boolean> {
  const key = stepKey();
  if (!key) return false;
  await db.query(
    `INSERT INTO second_steps (user_id, pending, pending_at) VALUES ($1, $2, now())
     ON CONFLICT (user_id) DO UPDATE SET pending = EXCLUDED.pending, pending_at = now()`,
    [userId, seal(key, userId, newSecret())],
  );
  return true;
}

/** The secret waiting to be scanned, or null. Only ever shown to its own account. */
export async function pendingSecret(db: Db, userId: number): Promise<Buffer | null> {
  const key = stepKey();
  const [r] = await db.query<{ pending: string }>(`SELECT pending FROM second_steps WHERE user_id = $1 AND pending IS NOT NULL AND pending_at > now() - $2::integer * interval '1 minute'`, [userId, SETUP_MINUTES]);
  return key && r ? unseal(key, userId, r.pending) : null;
}

/** Ten new codes in place of any old ones. Returned once, here; only their hashes are kept. */
async function makeRecoveryCodes(t: Db, userId: number): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode);
  const salt = randomBytes(16).toString('base64');
  const hashes = await Promise.all(codes.map((c) => hashRecovery(c, salt)));
  await t.query('UPDATE second_steps SET recovery_salt = $2 WHERE user_id = $1', [userId, salt]);
  await t.query('DELETE FROM recovery_codes WHERE user_id = $1', [userId]);
  for (const h of hashes) await t.query('INSERT INTO recovery_codes (user_id, code_hash) VALUES ($1, $2)', [userId, h]);
  return codes;
}

/**
 * The first code from the app turns the step on, for this session too. Every other session has the step still to do, and
 * Claude connections made without it end. Null if the code is wrong or the QR code is too old.
 */
export async function finishSetup(db: Db, token: string, typed: unknown, now = Date.now()): Promise<{ token: string; codes: string[] } | null> {
  const read = readTyped(typed);
  if (!read || !('app' in read)) return null;
  return db.tx(async (t) => {
    const userId = await hold(t, token);
    if (userId === null) return null;
    // Still an admin now, with the account held: a role change either came first or waits for this.
    if (!(await t.query(`SELECT 1 FROM users WHERE id = $1 AND role = 'admin'`, [userId])).length) return null;
    await t.query('SELECT 1 FROM second_steps WHERE user_id = $1 FOR UPDATE', [userId]);
    const secret = await pendingSecret(t, userId);
    const counter = secret && matchCode(secret, read.app, 0, now);
    if (!counter) return null;
    await t.query(
      `UPDATE second_steps SET secret = pending, set_up_at = now(), last_counter = $2, pending = NULL, pending_at = NULL, misses = 0, misses_from = NULL, locked_until = NULL WHERE user_id = $1`,
      [userId, counter],
    );
    const codes = await makeRecoveryCodes(t, userId);
    await t.query('UPDATE sessions SET stepped_at = NULL WHERE user_id = $1', [userId]);
    await endConnections(t, userId);
    await writeActivity(t, 'second_step_on', userId);
    const next = await renew(t, token, true);
    if (!next) throw new Error('The session ended during setup.'); // undoes all of it
    return { token: next, codes };
  });
}

/** Ten new recovery codes; the old ones stop working. Null if the step isn't on. */
export async function replaceRecoveryCodes(db: Db, userId: number): Promise<string[] | null> {
  return db.tx(async (t) => {
    if (!(await t.query('SELECT 1 FROM second_steps WHERE user_id = $1 AND secret IS NOT NULL FOR UPDATE', [userId])).length) return null;
    const codes = await makeRecoveryCodes(t, userId);
    await writeActivity(t, 'recovery_codes_made', userId);
    return codes;
  });
}

/**
 * Takes the step, its secret and its codes off an account, and signs out every session that hadn't done it: one that
 * still owed the code must not become an admin's by the step going away. True if the step was on.
 */
export async function clearStep(t: Db, userId: number): Promise<boolean> {
  await t.query('DELETE FROM recovery_codes WHERE user_id = $1', [userId]);
  const [was] = await t.query<{ secret: string | null }>('DELETE FROM second_steps WHERE user_id = $1 RETURNING secret', [userId]);
  if (!was?.secret) return false;
  await t.query(`DELETE FROM sessions s WHERE s.user_id = $1 AND NOT ${STEPPED}`, [userId]);
  return true;
}

export async function turnOff(db: Db, userId: number): Promise<void> {
  await db.tx(async (t) => {
    await t.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]); // the account first, as everywhere
    if (await clearStep(t, userId)) await writeActivity(t, 'second_step_off', userId);
  });
}
