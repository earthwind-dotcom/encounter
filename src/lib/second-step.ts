import { createCipheriv, createDecipheriv, createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Db } from './db';

/**
 * The second sign-in step for admins: the rules and the arithmetic. What it does to an account is in second-step-db.ts.
 *
 * - A six-digit code from an authenticator app (RFC 6238: SHA-1, 30 seconds, the step before and after allowed).
 * - The app's secret is stored sealed (AES-256-GCM, tied to the account) with SECOND_STEP_KEY, which lives with the
 *   host and never in the database. Without that key nobody can set this up; someone who already has needs a recovery code.
 * - Until the step is done, an admin's session is a learner's (`getSessionUser` in auth.ts), so every check of the admin
 *   role anywhere refuses it. It holds for 24 hours, then the code is asked for again.
 */
export const STEP_PATH = '/second-step';
export const STEP_SETUP_PATH = '/account/second-step';
export const STEP_HOURS = 24;
/** How recently someone must have proved who they are to change how they sign in, or anyone's role. */
export const RECENT_MINUTES = 10;
/** The same, for what is finished on another page: Google's, or the one that asks about Claude. */
export const RECENT_MINUTES_AWAY = 20;
/** How long a new QR code can be used. */
export const SETUP_MINUTES = 15;

/** What an admin still owes: the code, or setting it up (only when this server requires it). */
export type StepOwed = 'enter' | 'setup';
export const stepHref = (owed: StepOwed, next: string) => (owed === 'setup' ? STEP_SETUP_PATH : `${STEP_PATH}?next=${encodeURIComponent(next)}`);

/** REQUIRE_ADMIN_SECOND_STEP=1: an admin who hasn't set the step up isn't treated as one until they do. Off unless set. */
export const stepRequired = (env: NodeJS.ProcessEnv = process.env) => env.REQUIRE_ADMIN_SECOND_STEP === '1';

// ---------- for SQL: `u` is the users row, `s` the sessions row ----------

export const HAS_STEP = '(EXISTS (SELECT 1 FROM second_steps x WHERE x.user_id = u.id AND x.secret IS NOT NULL))';
export const STEPPED = `COALESCE(s.stepped_at > now() - interval '${STEP_HOURS} hours', false)`;
/** True when this session may act as an admin. `required` is the parameter holding `stepRequired()`. */
export const stepDone = (required: string) => `(CASE WHEN ${HAS_STEP} THEN ${STEPPED} ELSE NOT ${required}::boolean END)`;

/** True when the person has just signed in or said again who they are, within the minutes in that parameter. With the second step on, only its code counts. */
export const provedWithin = (minutes: string) =>
  `COALESCE((CASE WHEN u.role = 'admin' AND ${HAS_STEP} THEN s.stepped_at ELSE GREATEST(s.created_at, s.proved_at) END) > now() - ${minutes}::integer * interval '1 minute', false)`;

// ---------- the key, and sealing the secret ----------

/** 32 bytes, as `openssl rand -base64 32` prints them. Anything else counts as no key. */
export function stepKey(env: NodeJS.ProcessEnv = process.env): Buffer | null {
  const raw = (env.SECOND_STEP_KEY ?? '').trim();
  return /^[A-Za-z0-9+/]{43}=$/.test(raw) ? Buffer.from(raw, 'base64') : null;
}

const owner = (userId: number) => Buffer.from(`encounter second step ${userId}`);

export function seal(key: Buffer, userId: number, secret: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv).setAAD(owner(userId));
  const body = Buffer.concat([c.update(secret), c.final()]);
  return ['v1', iv, c.getAuthTag(), body].map((p) => (typeof p === 'string' ? p : p.toString('base64url'))).join('.');
}

/** Null when it was sealed with another key, for another account, or has been altered. */
export function unseal(key: Buffer, userId: number, sealed: string): Buffer | null {
  const [v, iv, tag, body] = sealed.split('.');
  if (v !== 'v1' || !iv || !tag || !body) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'), { authTagLength: 16 }).setAAD(owner(userId)).setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(body, 'base64url')), d.final()]);
  } catch {
    return null;
  }
}

// ---------- codes from the app ----------

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(b: Buffer): string {
  let bits = '';
  for (const x of b) bits += x.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? []).map((g) => BASE32[parseInt(g.padEnd(5, '0'), 2)]).join('');
}

export const newSecret = () => randomBytes(20);
/** What the QR code holds. The email is only a label in the person's own app, left out when it's too long for the code (src/lib/qr.ts). */
export function otpauthUri(secret: Buffer, email: string): string {
  const label = encodeURIComponent(`Encounter:${email}`);
  return `otpauth://totp/${label.length > 120 ? 'Encounter' : label}?secret=${base32(secret)}&issuer=Encounter`;
}

/** RFC 4226 with SHA-1. Six digits unless the RFC's own examples ask for eight. */
export function codeAt(secret: Buffer, counter: number, digits = 6): string {
  const at = Buffer.alloc(8);
  at.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', secret).update(at).digest();
  const n = h.readUInt32BE(h[h.length - 1] & 15) & 0x7fffffff;
  return String(n % 10 ** digits).padStart(digits, '0');
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Which 30-second step the code belongs to, if it is a right one that is newer than the last one used. Null otherwise. */
export function matchCode(secret: Buffer, code: string, lastUsed: number, now = Date.now()): number | null {
  const at = Math.floor(now / 30_000);
  let found: number | null = null;
  for (const c of [at - 1, at, at + 1]) if (same(codeAt(secret, c), code) && c > lastUsed) found ??= c;
  return found;
}

// ---------- recovery codes ----------

export const RECOVERY_CODES = 10;
/** 80 random bits, as ABCD-EFGH-IJKL-MNOP. */
export const newRecoveryCode = () => base32(randomBytes(10)).match(/.{4}/g)!.join('-');

/** What someone typed: a code from the app, a recovery code however they spaced it, or neither. */
export function readTyped(typed: unknown): { app: string } | { recovery: string } | null {
  if (typeof typed !== 'string' || typed.length > 60) return null;
  const t = typed.toUpperCase().replace(/[\s-]/g, '');
  if (/^\d{6}$/.test(t)) return { app: t };
  // 0, 1 and 8 are never in one, so they can only be O, I and B misread.
  const r = t.replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B');
  return /^[A-Z2-7]{16}$/.test(r) ? { recovery: r } : null;
}

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
/** One salt for a person's ten codes, so checking one costs one scrypt and not ten. */
export const hashRecovery = async (code: string, salt: string) => (await scrypt(code.replace(/-/g, ''), Buffer.from(salt, 'base64'), 32, { N: 16384, r: 8, p: 1 })).toString('base64');

/** Secrets nobody finished setting up go after a day, and so does the count of wrong codes once its wait is over. Run by the daily clean-up. */
export async function purgeSetups(db: Db): Promise<void> {
  await db.query(`UPDATE second_steps SET pending = NULL, pending_at = NULL WHERE pending_at < now() - interval '1 day'`);
  await db.query('DELETE FROM second_steps WHERE secret IS NULL AND pending IS NULL');
  await db.query(`UPDATE second_steps SET misses = 0, misses_from = NULL, locked_until = NULL WHERE misses_from < now() - interval '1 day' AND COALESCE(locked_until <= now(), true)`);
}
