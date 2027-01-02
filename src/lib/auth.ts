import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Db } from './db';
import { purgeActivity, writeActivity } from './activity';
import { endConnections, purgeConnector } from './connector/oauth';
import { HAS_STEP, purgeSetups, RECENT_MINUTES_AWAY, STEPPED, stepRequired, type StepOwed } from './second-step';

/**
 * Accounts and sessions, with no third-party auth service. Sign in with Google (optional) is
 * plain OpenID Connect in google.ts and lands in the same sessions; see `resolveGoogleSignIn`.
 *
 * - Passwords: scrypt with a per-user salt, compared in constant time.
 * - Sessions: a random 256-bit token in an httpOnly cookie. The database stores only its
 *   SHA-256, so a leaked database can't be replayed as a login, and sign-out revokes at once.
 * - Roles: `learner` (everyone), `facilitator` (sees facilitator guides and conversation
 *   requests), `admin` (also manages roles). An admin who still owes the second sign-in step
 *   (second-step.ts) is a `learner` until it's done: see `getSessionUser`.
 */
const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;

export type Role = 'learner' | 'facilitator' | 'admin';
export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  lang: 'en' | 'es' | 'pt';
  /** An admin with the second step still to do. `role` says learner until then. */
  step?: StepOwed;
}

export const SESSION_COOKIE = 'enc_session';
const SESSION_DAYS = 60;
const DAY_MS = 86_400_000;
export const SESSION_MAX_AGE_S = SESSION_DAYS * 86_400;
export const MIN_PASSWORD_LENGTH = 10;
export const sessionCookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_MAX_AGE_S }) as const;

const SCRYPT = { N: 16384, r: 8, p: 1 } as const;
const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEYLEN, SCRYPT);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, SCRYPT);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Checking a password against this when the email doesn't exist keeps response time level,
// so timing can't reveal which emails have accounts.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString('hex')));

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export const normalizeEmail = (email: unknown) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

const USER_COLUMNS = 'id, email, name, role, lang';

export async function findUserByEmail(db: Db, email: string): Promise<User | null> {
  const rows = await db.query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE email = $1`, [normalizeEmail(email)]);
  return rows[0] ?? null;
}

/**
 * Who starts as admin. In production, only emails listed in ADMIN_EMAILS (comma-separated),
 * so a stranger can't sign up first on a fresh deploy and take over. Locally, with no list set,
 * the first account is admin for convenience.
 */
async function defaultRole(db: Db, email: string): Promise<Role> {
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map(normalizeEmail).filter(Boolean);
  if (admins.includes(normalizeEmail(email))) return 'admin';
  if (admins.length === 0 && process.env.NODE_ENV !== 'production') {
    const [{ n }] = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM users');
    if (n === 0) return 'admin';
  }
  return 'learner';
}

export async function createUser(
  db: Db,
  { email, name, password, lang = 'en', role }: { email: string; name: string; password: string; lang?: User['lang']; role?: Role },
): Promise<User> {
  const hash = await hashPassword(password);
  const starts = role ?? (await defaultRole(db, email));
  return db.tx(async (t) => {
    const [user] = await t.query<User>(`INSERT INTO users (email, name, password_hash, lang, role) VALUES ($1, $2, $3, $4, $5) RETURNING ${USER_COLUMNS}`, [
      normalizeEmail(email),
      name.trim(),
      hash,
      lang,
      starts,
    ]);
    // An admin nobody made by hand is in the activity record too.
    if (!role && starts === 'admin') await writeActivity(t, 'admin_by_settings', null, user.id);
    return user;
  });
}

/**
 * Sign-up's answer when the email already has an account. By default it says so (the old
 * behaviour). With SIGNUP_SAME_ANSWER=1 (decision 10, off until Irwin turns it on) it answers like
 * a new sign-up: same hashing work, same redirect, no error, and the account's owner gets an email
 * (`signupNoticeEmail`) instead. Having an account here is itself sensitive for this audience.
 */
export const signupSameAnswer = (env: NodeJS.ProcessEnv = process.env) => env.SIGNUP_SAME_ANSWER === '1';

export type SignUpResult = { kind: 'created'; user: User } | { kind: 'exists' } | { kind: 'exists_quiet'; owner: User };

export async function registerAccount(
  db: Db,
  input: { email: string; name: string; password: string; lang?: User['lang'] },
  { sameAnswer }: { sameAnswer: boolean },
): Promise<SignUpResult> {
  const owner = await findUserByEmail(db, input.email);
  if (owner) {
    if (!sameAnswer) return { kind: 'exists' };
    // The same scrypt work a new account costs, so response time stays in the same class.
    await hashPassword(input.password);
    return { kind: 'exists_quiet', owner };
  }
  return { kind: 'created', user: await createUser(db, input) };
}

const SIGNUP_NOTICE = {
  subject: { en: 'Someone tried to make an account with your email', es: 'Alguien intentó crear una cuenta con tu correo', pt: 'Alguém tentou criar uma conta com seu e-mail' },
  body: {
    en: 'Hi {name},\n\nSomeone just tried to create an Encounter account with this email address. You already have one, so nothing changed.\n\nIf it was you, sign in with the button below. If you forgot your password, reset it here: {forgot}\n\nIf it wasn’t you, you can ignore this email.',
    es: 'Hola, {name}:\n\nAlguien acaba de intentar crear una cuenta de Encounter con este correo. Ya tienes una, así que nada cambió.\n\nSi fuiste tú, entra con el botón de abajo. Si olvidaste tu contraseña, restablécela aquí: {forgot}\n\nSi no fuiste tú, puedes ignorar este correo.',
    pt: 'Olá, {name}:\n\nAlguém acabou de tentar criar uma conta no Encounter com este e-mail. Você já tem uma, então nada mudou.\n\nSe foi você, entre pelo botão abaixo. Se esqueceu sua senha, redefina aqui: {forgot}\n\nSe não foi você, pode ignorar este e-mail.',
  },
  button: { en: 'Sign in', es: 'Entrar', pt: 'Entrar' },
};

/** The note an account's owner gets when someone signs up with their address (flag on only). */
export function signupNoticeEmail(owner: Pick<User, 'email' | 'name'>, lang: User['lang'], site: string) {
  return {
    to: owner.email,
    subject: SIGNUP_NOTICE.subject[lang],
    text: SIGNUP_NOTICE.body[lang].replace('{name}', owner.name).replace('{forgot}', `${site}/forgot`),
    action: { label: SIGNUP_NOTICE.button[lang], href: `${site}/signin` },
  };
}

/** Someone whose password was just checked, and the stored hash it matched. `startSession` signs them in only while that hash stands. */
export interface Verified { user: User; hash: string }

export const authenticate = async (db: Db, email: string, password: string): Promise<Verified | null> => (await checkPassword(db, email, password)).verified;

/** The same, and whose account the email names, right password or not: for the activity record, never for the answer. */
export async function checkPassword(db: Db, email: string, password: string): Promise<{ verified: Verified | null; accountId: number | null }> {
  const rows = await db.query<User & { password_hash: string }>(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE email = $1`,
    [normalizeEmail(email)],
  );
  const row = rows[0];
  const ok = await verifyPassword(password, row?.password_hash ?? (await getDummyHash()));
  if (!row || !ok) return { verified: null, accountId: row?.id ?? null };
  await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [row.id]);
  return { verified: { user: { id: row.id, email: row.email, name: row.name, role: row.role, lang: row.lang }, hash: row.password_hash }, accountId: row.id };
}

/**
 * A session for someone who just gave their password. Null if the password was changed in between: checking it and
 * making the session are one statement, so a sign-in with the old password can't slip past the change.
 */
export async function startSession(db: Db, v: Verified, userAgent = ''): Promise<string | null> {
  const token = randomBytes(32).toString('base64url');
  const made = await db.query(
    `INSERT INTO sessions (id, user_id, expires_at, user_agent)
     SELECT $1, id, $2::timestamptz, $3 FROM users WHERE id = $4 AND password_hash = $5 FOR SHARE RETURNING 1`,
    [sha256(token), new Date(Date.now() + SESSION_DAYS * DAY_MS).toISOString(), userAgent.slice(0, 200), v.user.id, v.hash],
  );
  return made.length ? token : null;
}

export async function createSession(db: Db, userId: number, userAgent = ''): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.query('INSERT INTO sessions (id, user_id, expires_at, user_agent) VALUES ($1, $2, $3, $4)', [
    sha256(token),
    userId,
    new Date(Date.now() + SESSION_DAYS * DAY_MS).toISOString(),
    userAgent.slice(0, 200),
  ]);
  return token;
}

/**
 * The user behind a session token, or null. A sign-in ends 60 days after it began, used or not, as its cookie does.
 * An admin whose session hasn't done the second step comes back as a learner with `step` set, so everything that checks
 * for an admin refuses them without having to know about it.
 */
export async function getSessionUser(db: Db, token: string | undefined | null): Promise<User | null> {
  if (!token) return null;
  const id = sha256(token);
  const rows = await db.query<User & { live: boolean; has_step: boolean; stepped: boolean }>(
    `SELECT u.id, u.email, u.name, u.role, u.lang, ${HAS_STEP} AS has_step, ${STEPPED} AS stepped, (s.expires_at > now() AND s.created_at > now() - $2 * interval '1 day') AS live
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1`,
    [id, SESSION_DAYS],
  );
  const row = rows[0];
  if (!row) return null;
  if (!row.live) {
    await db.query('DELETE FROM sessions WHERE id = $1', [id]);
    return null;
  }
  const user: User = { id: row.id, email: row.email, name: row.name, role: row.role, lang: row.lang };
  const step = row.role !== 'admin' ? null : row.has_step ? (row.stepped ? null : 'enter') : stepRequired() ? 'setup' : null;
  return step ? { ...user, role: 'learner', step } : user;
}

export async function deleteSession(db: Db, token: string | undefined | null): Promise<void> {
  if (token) await db.query('DELETE FROM sessions WHERE id = $1', [sha256(token)]);
}

export const canFacilitate = (user: Pick<User, 'role'> | null) => user?.role === 'facilitator' || user?.role === 'admin';
/** Only whether to show the way to the desk: an admin with the second step still to do is sent there first. */
export const seesDesk = (user: Pick<User, 'role' | 'step'> | null) => canFacilitate(user) || !!user?.step;
/** Talk messages can hold disclosures of harm, sometimes by someone in a church: admins only, never table leaders. */
export const canReadTalk = (user: Pick<User, 'role'> | null) => user?.role === 'admin';

/**
 * Brute-force brake, three counters:
 * - 5 misses per email (or action) + IP locks that pair for 15 minutes;
 * - 30 misses per IP locks that IP for 15 minutes;
 * - 20 misses per email from ANY address lock that email for an hour (`accountBlocked`), so
 *   rotating addresses can't guess one person's password without limit. Only sign-in uses it, so
 *   a shared key like 'signup' never locks everyone.
 * The IP comes from `clientIpFrom` (client-ip.ts), which ignores the spoofable leftmost
 * X-Forwarded-For entries. In memory, which is enough for one server: it resets on deploy.
 * Every bump sweeps expired entries (at most once a minute) and the map is capped, so made-up
 * addresses can't grow it without bound.
 */
const WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_WINDOW_MS = 60 * 60 * 1000;
const ACCOUNT_LIMIT = 20;
const MAX_ENTRIES = 50_000;
const attempts = new Map<string, { count: number; first: number; window: number }>();
let lastSweep = 0;
const live = (e: { first: number; window: number }, now: number) => now - e.first <= e.window;
const over = (key: string, limit: number) => {
  const e = attempts.get(key);
  return !!e && live(e, Date.now()) && e.count >= limit;
};
function sweep(now: number) {
  for (const [k, e] of attempts) if (!live(e, now)) attempts.delete(k);
  // Still too big (a flood inside one window): drop the oldest. Maps iterate in insertion order.
  for (const k of attempts.keys()) {
    if (attempts.size <= MAX_ENTRIES) break;
    attempts.delete(k);
  }
  lastSweep = now;
}
const bump = (key: string, window = WINDOW_MS) => {
  const now = Date.now();
  if (now - lastSweep > 60_000 || attempts.size >= MAX_ENTRIES) sweep(now);
  const e = attempts.get(key);
  if (!e || !live(e, now)) attempts.set(key, { count: 1, first: now, window });
  else e.count++;
};
export const throttle = {
  isBlocked: (ip: string, key: string) => over(`k:${ip}|${key}`, 5) || over(`ip:${ip}`, 30),
  fail: (ip: string, key: string) => {
    bump(`k:${ip}|${key}`);
    bump(`ip:${ip}`);
  },
  succeed: (ip: string, key: string) => {
    attempts.delete(`k:${ip}|${key}`);
    attempts.delete(`acct:${key}`);
  },
  /** Too many misses on this email from any address in the last hour. */
  accountBlocked: (email: string) => over(`acct:${email}`, ACCOUNT_LIMIT),
  accountFail: (email: string) => bump(`acct:${email}`, ACCOUNT_WINDOW_MS),
  size: () => attempts.size,
  reset: () => {
    attempts.clear();
    lastSweep = 0;
  },
};

/**
 * Data retention: deletes sessions past their expiry and password-reset links created more than
 * 7 days ago (used or not; a link lives an hour, or 24 hours when an admin issues it). Safe to run
 * any time; `maybePurge` runs it at most once an hour, from both ways of signing in, from each call Claude
 * makes, and daily from housekeeping.ts.
 */
export const RESET_RETENTION_DAYS = 7;
export async function purge(db: Db, now = new Date()): Promise<{ sessions: number; resets: number }> {
  const sessions = await db.query<{ id: string }>('DELETE FROM sessions WHERE expires_at <= $1 RETURNING id', [now.toISOString()]);
  const resets = await db.query<{ id: string }>('DELETE FROM password_resets WHERE created_at < $1 RETURNING id', [
    new Date(now.getTime() - RESET_RETENTION_DAYS * DAY_MS).toISOString(),
  ]);
  return { sessions: sessions.length, resets: resets.length };
}

let lastPurge = 0;
const PURGE_EVERY_MS = 3_600_000;
/** Runs each part of the clean-up if it hasn't run in the last hour (per process). One that fails doesn't stop the others. True when all of them worked; never throws. */
export async function maybePurge(db: Db, now = Date.now()): Promise<boolean> {
  if (now - lastPurge < PURGE_EVERY_MS) return false;
  lastPurge = now;
  const parts = {
    sessions: () => purge(db, new Date(now)),
    connector: () => purgeConnector(db, new Date(now)),
    activity: () => purgeActivity(db),
    'second steps': () => purgeSetups(db),
  };
  let all = true;
  for (const [name, part] of Object.entries(parts)) {
    try {
      await part();
    } catch (e) {
      all = false;
      console.error('[purge] failed', name, e instanceof Error ? e.message : e);
    }
  }
  return all;
}
export const resetPurgeClock = () => void (lastPurge = 0);

/**
 * Password reset links are single use, and only the token's hash is stored. Using one signs the
 * person out everywhere else. Two ways in: the person asks for one by email (`/forgot`, valid an
 * hour), or an admin issues one and passes it on directly (valid 24 hours, the no-email stopgap).
 */
export const RESET_HOURS = 24;
export const EMAILED_RESET_HOURS = 1;

export async function createPasswordReset(db: Db, userId: number, createdBy: number | null, hours = RESET_HOURS): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  // One transaction: the older links are retired only if the new one is stored.
  await db.tx(async (t) => {
    await t.query('UPDATE password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [userId]);
    await t.query('INSERT INTO password_resets (id, user_id, expires_at, created_by) VALUES ($1, $2, $3, $4)', [
      sha256(token),
      userId,
      new Date(Date.now() + hours * 3_600_000).toISOString(),
      createdBy,
    ]);
  });
  return token;
}

/** The user a live reset token belongs to, or null. */
export async function checkPasswordReset(db: Db, token: string): Promise<{ id: number; name: string } | null> {
  const rows = await db.query<{ id: number; name: string }>(
    `SELECT u.id, u.name FROM password_resets r JOIN users u ON u.id = r.user_id
      WHERE r.id = $1 AND r.used_at IS NULL AND r.expires_at > now()`,
    [sha256(token)],
  );
  return rows[0] ?? null;
}

export async function redeemPasswordReset(db: Db, token: string, newPassword: string): Promise<number | null> {
  return (await setPasswordWithReset(db, token, newPassword))?.user.id ?? null;
}

/** The same, and what `startSession` needs to sign the person in with the password they just chose. */
export async function setPasswordWithReset(db: Db, token: string, newPassword: string): Promise<(Verified & { googleRemoved: boolean }) | null> {
  // One transaction: the link is spent only if the new password and the sign-out everywhere land too.
  return db.tx(async (t) => {
    const rows = await t.query<{ user_id: number }>(
      `UPDATE password_resets SET used_at = now()
        WHERE id = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id`,
      [sha256(token)],
    );
    const userId = rows[0]?.user_id;
    if (!userId) return null;
    const hash = await hashPassword(newPassword);
    const [user] = await t.query<User>(`UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING ${USER_COLUMNS}`, [hash, userId]);
    await t.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    // Someone with a stolen session could have connected their own Google account: only one with this account's own
    // email stays. Nobody is locked out, since the new password works, and they can connect another from their page.
    const removed = await t.query(
      `DELETE FROM identities i USING users u WHERE i.user_id = $1 AND u.id = i.user_id AND i.provider = 'google' AND lower(btrim(i.email)) <> lower(btrim(u.email)) RETURNING 1`,
      [userId],
    );
    await endConnections(t, userId); // a new password disconnects Claude too
    return { user, hash, googleRemoved: removed.length > 0 };
  });
}

// ---------- Sign in with Google ----------

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  /** From google.ts `googleIsAuthoritative`: Google vouches the person owns this address today. */
  authoritative: boolean;
}

export type GoogleOutcome =
  | { userId: number; created: boolean; /** Connected to an account that was already here. */ linked?: true }
  | { error: 'email_exists' | 'linked_elsewhere' | 'already_linked' | 'unverified' | 'signed_out' | 'confirm_first' };

/** Held by everything that links Google, and by a password reset, so one always sees what the other did. The account, then its sessions, then its links. */
const holdAccount = (t: Db, userId: number) => t.query('SELECT 1 FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);

/** The account behind a session that is live right now, held so it can't end until the transaction does. Null if it has ended. */
async function holdSession(t: Db, token: string): Promise<number | null> {
  const id = sha256(token);
  const [s] = await t.query<{ user_id: number }>('SELECT user_id FROM sessions WHERE id = $1', [id]);
  if (!s) return null;
  await holdAccount(t, s.user_id);
  const live = await t.query('SELECT 1 FROM sessions WHERE id = $1 AND expires_at > now() FOR KEY SHARE', [id]);
  return live.length ? s.user_id : null;
}

/**
 * Decides who a Google sign-in is, in one transaction. In order:
 * 1. The Google account is already linked: that account (or, if someone else is signed in and it
 *    belongs to a different account, refuse).
 * 2. Someone is signed in (connecting from their page): link it to them, if their session is still
 *    live and they have just said who they are. A password reset ends it, so a stolen one can't leave a way back in.
 * 3. An account already has this email: link only when Google is authoritative for the address
 *    (Gmail or Workspace). Otherwise the person signs in with their password and connects Google
 *    from their page, so an old address on someone else's Google account can't take an account over.
 * 4. Nobody: a new account, with no password, if Google has verified the email.
 *
 * A link is never replaced: with a different Google account already connected, 2 and 3 refuse.
 */
export async function resolveGoogleSignIn(
  db: Db,
  p: GoogleProfile,
  { sessionToken = null, lang = 'en' }: { sessionToken?: string | null; lang?: User['lang'] } = {},
): Promise<GoogleOutcome> {
  const email = normalizeEmail(p.email);
  return db.tx(async (t): Promise<GoogleOutcome> => {
    const current = sessionToken === null ? null : await holdSession(t, sessionToken);
    if (sessionToken !== null && current === null) return { error: 'signed_out' };

    const linkedTo = async () => (await t.query<{ user_id: number }>("SELECT user_id FROM identities WHERE provider = 'google' AND subject = $1", [p.sub]))[0]?.user_id ?? null;
    let userId = await linkedTo();
    if (userId !== null && current !== null && current !== userId) return { error: 'linked_elsewhere' };
    if (userId !== null && current === null) {
      // A password reset may be removing this very link: wait for it, then look again.
      await holdAccount(t, userId);
      userId = await linkedTo();
    }
    if (userId !== null) {
      // Only an address Google has verified is kept: a reset trusts it to tell the person's own link from another.
      if (p.emailVerified) await t.query("UPDATE identities SET email = $1 WHERE provider = 'google' AND subject = $2", [email, p.sub]);
      await t.query('UPDATE users SET last_login_at = now() WHERE id = $1', [userId]);
      return { userId, created: false };
    }

    const link = async (id: number, created = false): Promise<GoogleOutcome> => {
      if ((await t.query("SELECT 1 FROM identities WHERE provider = 'google' AND user_id = $1", [id])).length) return { error: 'already_linked' };
      await t.query("INSERT INTO identities (provider, subject, user_id, email) VALUES ('google', $1, $2, $3)", [p.sub, id, email]);
      await t.query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
      return created ? { userId: id, created } : { userId: id, created, linked: true };
    };

    if (current !== null) {
      if (!p.emailVerified) return { error: 'unverified' };
      const { provedRecently } = await import('./second-step-db');
      return (await provedRecently(t, sessionToken!, RECENT_MINUTES_AWAY)) ? link(current) : { error: 'confirm_first' };
    }

    const existing = await findUserByEmail(t, email);
    if (existing) {
      if (!p.authoritative) return { error: 'email_exists' };
      await holdAccount(t, existing.id);
      return link(existing.id);
    }

    if (!p.emailVerified) return { error: 'unverified' };
    const role = await defaultRole(t, email);
    const rows = await t.query<{ id: number }>(
      'INSERT INTO users (email, name, password_hash, lang, role) VALUES ($1, $2, NULL, $3, $4) RETURNING id',
      [email, p.name.trim() || email.split('@')[0], lang, role],
    );
    if (role === 'admin') await writeActivity(t, 'admin_by_settings', null, rows[0].id);
    return link(rows[0].id, true);
  });
}

/**
 * The same, and the session's key: a new session for someone who wasn't signed in, and a new key for the session of
 * someone who was and has just said again who they are. Connecting Google changes no key. One transaction, so a
 * password reset at that moment ends the session too.
 */
export async function signInWithGoogle(db: Db, p: GoogleProfile, o: { sessionToken?: string | null; lang?: User['lang']; userAgent?: string }): Promise<{ outcome: GoogleOutcome; token: string | null }> {
  return db.tx(async (t) => {
    const outcome = await resolveGoogleSignIn(t, p, o);
    if ('error' in outcome || (outcome.linked && o.sessionToken)) return { outcome, token: null };
    if (!o.sessionToken) return { outcome, token: await createSession(t, outcome.userId, o.userAgent) };
    const { renew } = await import('./second-step-db');
    const token = await renew(t, o.sessionToken, false);
    return token ? { outcome, token } : { outcome: { error: 'signed_out' }, token: null };
  });
}

/** How a person can sign in, for their account page. */
export async function signInMethods(db: Db, userId: number): Promise<{ hasPassword: boolean; googleEmail: string | null }> {
  const [u] = await db.query<{ has_password: boolean }>('SELECT password_hash IS NOT NULL AS has_password FROM users WHERE id = $1', [userId]);
  const [g] = await db.query<{ email: string }>("SELECT email FROM identities WHERE provider = 'google' AND user_id = $1", [userId]);
  return { hasPassword: !!u?.has_password, googleEmail: g?.email ?? null };
}

/** Disconnects Google, but never the last way in: an account without a password keeps it. True when it was connected and now isn't. */
export async function unlinkGoogle(db: Db, userId: number): Promise<boolean> {
  const { hasPassword } = await signInMethods(db, userId);
  if (!hasPassword) return false;
  return (await db.query("DELETE FROM identities WHERE provider = 'google' AND user_id = $1 RETURNING 1", [userId])).length > 0;
}
