import { beforeEach, describe, expect, it } from 'vitest';
import { MIGRATIONS } from '@/lib/migrations';
import { createTestDb, migrate, type Db } from '@/lib/db';
import {
  authenticate,
  createSession,
  createUser,
  deleteSession,
  getSessionUser,
  hashPassword,
  throttle,
  verifyPassword,
} from '@/lib/auth';

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
  throttle.reset();
});

describe('passwords', () => {
  it('verifies the right password and rejects others', async () => {
    const h = await hashPassword('correct horse battery');
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
  });
  it('salts every hash', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });
});

describe('accounts', () => {
  it('makes the first account admin and later ones learners', async () => {
    const a = await createUser(db, { email: 'First@Example.org', name: 'A', password: 'long enough pw' });
    const b = await createUser(db, { email: 'b@example.org', name: 'B', password: 'long enough pw' });
    expect(a.role).toBe('admin');
    expect(a.email).toBe('first@example.org');
    expect(b.role).toBe('learner');
  });
  it('authenticates case-insensitively and never returns the hash', async () => {
    await createUser(db, { email: 'x@example.org', name: 'X', password: 'long enough pw' });
    const u = await authenticate(db, ' X@Example.org ', 'long enough pw');
    expect(u?.user.email).toBe('x@example.org');
    expect(u && 'password_hash' in u.user).toBe(false);
    expect(await authenticate(db, 'x@example.org', 'nope')).toBeNull();
    expect(await authenticate(db, 'nobody@example.org', 'long enough pw')).toBeNull();
  });
  it('in production, makes admin only the emails in ADMIN_EMAILS', async () => {
    const env = process.env as Record<string, string | undefined>;
    const prev = { node: env.NODE_ENV, admins: env.ADMIN_EMAILS };
    env.NODE_ENV = 'production';
    try {
      env.ADMIN_EMAILS = '';
      const first = await createUser(db, { email: 'stranger@example.org', name: 'S', password: 'long enough pw' });
      expect(first.role).toBe('learner');
      env.ADMIN_EMAILS = 'Owner@Example.org, other@example.org';
      const owner = await createUser(db, { email: 'owner@example.org', name: 'O', password: 'long enough pw' });
      expect(owner.role).toBe('admin');
    } finally {
      env.NODE_ENV = prev.node;
      env.ADMIN_EMAILS = prev.admins;
    }
  });
  it('rejects a duplicate email', async () => {
    await createUser(db, { email: 'd@example.org', name: 'D', password: 'long enough pw' });
    await expect(createUser(db, { email: 'D@example.org', name: 'D2', password: 'long enough pw' })).rejects.toThrow();
  });
});

describe('sessions', () => {
  it('stores only a hash of the token and revokes on sign-out', async () => {
    const u = await createUser(db, { email: 's@example.org', name: 'S', password: 'long enough pw' });
    const token = await createSession(db, u.id, 'test');
    const rows = await db.query<{ id: string }>('SELECT id FROM sessions');
    expect(rows[0].id).not.toBe(token);
    expect((await getSessionUser(db, token))?.id).toBe(u.id);
    await deleteSession(db, token);
    expect(await getSessionUser(db, token)).toBeNull();
  });
  it('drops expired sessions', async () => {
    const u = await createUser(db, { email: 'e@example.org', name: 'E', password: 'long enough pw' });
    const token = await createSession(db, u.id);
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 day'");
    expect(await getSessionUser(db, token)).toBeNull();
    expect(await db.query('SELECT 1 FROM sessions')).toHaveLength(0);
  });
  it('deleting a user removes their sessions, progress and notes', async () => {
    const u = await createUser(db, { email: 'g@example.org', name: 'G', password: 'long enough pw' });
    await createSession(db, u.id);
    await db.query("INSERT INTO progress (user_id, item_key) VALUES ($1, 'course:1')", [u.id]);
    await db.query("INSERT INTO notes (user_id, item_key, body) VALUES ($1, 'course:1', 'private')", [u.id]);
    await db.query('DELETE FROM users WHERE id = $1', [u.id]);
    for (const t of ['sessions', 'progress', 'notes']) expect(await db.query(`SELECT 1 FROM ${t}`)).toHaveLength(0);
  });
});

describe('throttle', () => {
  it('locks a key after five failures', () => {
    for (let i = 0; i < 5; i++) throttle.fail('1.1.1.1', 'k');
    expect(throttle.isBlocked('1.1.1.1', 'k')).toBe(true);
    expect(throttle.isBlocked('2.2.2.2', 'k')).toBe(false);
  });
});

describe('migrations', () => {
  it('are safe to run twice', async () => {
    await migrate(db);
    const rows = await db.query<{ id: number }>('SELECT id FROM schema_migrations ORDER BY id');
    expect(rows.map((r) => r.id)).toEqual(MIGRATIONS.map((m) => m.id));
  });
});

describe('cohorts', () => {
  it('lets a learner join by code and shows the facilitator completion only', async () => {
    const { createCohort, joinCohort, cohortProgress, canManageCohort, normalizeCode } = await import('@/lib/cohorts');
    const fac = await createUser(db, { email: 'f@example.org', name: 'Fac', password: 'long enough pw', role: 'facilitator' });
    const other = await createUser(db, { email: 'o@example.org', name: 'Other', password: 'long enough pw', role: 'facilitator' });
    const learner = await createUser(db, { email: 'l@example.org', name: 'Learner', password: 'long enough pw' });
    const c = await createCohort(db, 'Spring', fac.id);
    expect(c.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(await joinCohort(db, learner.id, 'nope')).toBeNull();
    expect((await joinCohort(db, learner.id, ` ${c.code.toLowerCase()} `))?.id).toBe(c.id);
    await db.query("INSERT INTO progress (user_id, item_key) VALUES ($1, 'course:3'), ($1, 'question:hell')", [learner.id]);
    await db.query("INSERT INTO notes (user_id, item_key, body) VALUES ($1, 'course:3', 'secret')", [learner.id]);
    const p = await cohortProgress(db, c.id);
    expect(p).toEqual([expect.objectContaining({ name: 'Learner', done: [3] })]);
    expect(JSON.stringify(p)).not.toContain('secret');
    expect(await canManageCohort(db, fac, c.id)).toBe(true);
    expect(await canManageCohort(db, other, c.id)).toBe(false);
    expect(await canManageCohort(db, learner, c.id)).toBe(false);
    expect(normalizeCode('ab-c 12')).toBe('ABC12');
  });
  it('refuses to join an archived group', async () => {
    const { createCohort, joinCohort } = await import('@/lib/cohorts');
    const fac = await createUser(db, { email: 'f2@example.org', name: 'Fac', password: 'long enough pw', role: 'facilitator' });
    const c = await createCohort(db, 'Old', fac.id);
    await db.query('UPDATE cohorts SET archived = true WHERE id = $1', [c.id]);
    expect(await joinCohort(db, fac.id, c.code)).toBeNull();
  });
  it('shows a join link only the group name, start date and the leader’s first name', async () => {
    const { createCohort, cohortInvite, isCohortMember, joinCohort } = await import('@/lib/cohorts');
    const fac = await createUser(db, { email: 'f3@example.org', name: 'Maria  de la Cruz', password: 'long enough pw', role: 'facilitator' });
    const learner = await createUser(db, { email: 'l3@example.org', name: 'Learner Three', password: 'long enough pw' });
    const c = await createCohort(db, 'Tuesday table', fac.id, '2027-01-12');
    const invite = await cohortInvite(db, c.code.toLowerCase());
    expect(invite).toEqual({ id: c.id, name: 'Tuesday table', code: c.code, starts_on: '2027-01-12', leader: 'Maria', course: 'course' });
    expect(JSON.stringify(invite)).not.toContain('Cruz');
    expect(JSON.stringify(invite)).not.toContain('f3@');
    expect(await cohortInvite(db, 'ZZZZZZ')).toBeNull();
    expect(await cohortInvite(db, '')).toBeNull();
    expect(await isCohortMember(db, learner.id, c.id)).toBe(false);
    await joinCohort(db, learner.id, c.code);
    expect(await isCohortMember(db, learner.id, c.id)).toBe(true);
    await db.query('UPDATE cohorts SET archived = true WHERE id = $1', [c.id]);
    expect(await cohortInvite(db, c.code)).toBeNull();
  });
});

describe('password reset links', () => {
  it('work once, change the password, and sign the person out elsewhere', async () => {
    const { createPasswordReset, checkPasswordReset, redeemPasswordReset } = await import('@/lib/auth');
    const admin = await createUser(db, { email: 'a@example.org', name: 'A', password: 'long enough pw', role: 'admin' });
    const u = await createUser(db, { email: 'r@example.org', name: 'R', password: 'old password 1' });
    const session = await createSession(db, u.id);
    const token = await createPasswordReset(db, u.id, admin.id);
    expect((await checkPasswordReset(db, token))?.id).toBe(u.id);
    expect(await redeemPasswordReset(db, token, 'new password 22')).toBe(u.id);
    expect(await authenticate(db, 'r@example.org', 'new password 22')).not.toBeNull();
    expect(await authenticate(db, 'r@example.org', 'old password 1')).toBeNull();
    expect(await getSessionUser(db, session)).toBeNull();
    expect(await redeemPasswordReset(db, token, 'again password 3')).toBeNull();
  });
  it('expire, and a newer link cancels older ones', async () => {
    const { createPasswordReset, checkPasswordReset } = await import('@/lib/auth');
    const u = await createUser(db, { email: 'x2@example.org', name: 'X', password: 'long enough pw' });
    const first = await createPasswordReset(db, u.id, u.id);
    const second = await createPasswordReset(db, u.id, u.id);
    expect(await checkPasswordReset(db, first)).toBeNull();
    expect(await checkPasswordReset(db, second)).not.toBeNull();
    await db.query("UPDATE password_resets SET expires_at = now() - interval '1 minute'");
    expect(await checkPasswordReset(db, second)).toBeNull();
  });
});

describe('emailed password reset', () => {
  it('issues a short-lived token with no creator, which redeems once', async () => {
    const { createPasswordReset, checkPasswordReset, redeemPasswordReset, EMAILED_RESET_HOURS } = await import('@/lib/auth');
    const u = await createUser(db, { email: 'reset@example.com', name: 'R', password: 'old-password-123' });
    const token = await createPasswordReset(db, u.id, null, EMAILED_RESET_HOURS);
    const rows = await db.query<{ hours: number }>(`SELECT EXTRACT(EPOCH FROM (expires_at - now())) / 3600 AS hours FROM password_resets`);
    // The expiry is set from the app's clock and read against the database's: on real Postgres they
    // can differ by a few milliseconds, so allow five seconds of skew.
    expect(Number(rows[0].hours)).toBeLessThanOrEqual(1 + 5 / 3600);
    expect(Number(rows[0].hours)).toBeGreaterThan(0.99);
    expect(await checkPasswordReset(db, token)).toMatchObject({ id: u.id });
    expect(await redeemPasswordReset(db, token, 'new-password-456')).toBe(u.id);
    expect(await redeemPasswordReset(db, token, 'again-password-789')).toBeNull();
    expect(await authenticate(db, 'reset@example.com', 'new-password-456')).not.toBeNull();
  });
});

describe('email', () => {
  it('sends nothing without a provider, and escapes the HTML version', async () => {
    const { sendEmail, renderEmailHtml } = await import('@/lib/email');
    delete process.env.RESEND_API_KEY;
    expect(await sendEmail({ to: 'a@example.com', subject: 's', text: 'hi' })).toEqual({ sent: false });
    const html = renderEmailHtml({ to: 'a@example.com', subject: 's', text: '<b>x</b>', action: { label: 'Go', href: 'https://e.test/?a=1&b=2' } });
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('a=1&amp;b=2');
  });
});

describe('gmail sender', () => {
  it('builds a UTF-8 multipart message and a verifiable delegation JWT', async () => {
    const { buildMime, serviceAccountAssertion } = await import('@/lib/email');
    const { generateKeyPairSync, createVerify } = await import('node:crypto');
    const mime = buildMime({ to: 'a@example.com', subject: 'Elige una contraseña nueva', text: 'Hola', action: { label: 'Go', href: 'https://e.test/r/x' } }, 'Encounter <team@example.com>');
    expect(mime).toContain('Subject: =?UTF-8?B?');
    expect(mime).toContain('multipart/alternative');
    expect(Buffer.from(mime.split('\r\n\r\n')[2].split('\r\n--')[0].replace(/\r\n/g, ''), 'base64').toString()).toContain('https://e.test/r/x');

    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const jwt = serviceAccountAssertion({ client_email: 'svc@p.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString() }, 'team@example.com', 1000);
    const [h, c, sig] = jwt.split('.');
    const claims = JSON.parse(Buffer.from(c, 'base64url').toString());
    expect(claims).toMatchObject({ iss: 'svc@p.iam.gserviceaccount.com', sub: 'team@example.com', scope: 'https://www.googleapis.com/auth/gmail.send', exp: 4600 });
    expect(createVerify('RSA-SHA256').update(`${h}.${c}`).verify(publicKey, Buffer.from(sig, 'base64url'))).toBe(true);
  });
});
