import { describe, expect, it } from 'vitest';
import { createTestDb, migrate, tx, type Db } from '@/lib/db';
import { MIGRATIONS } from '@/lib/migrations';
import { createPasswordReset, createSession, createUser, redeemPasswordReset, checkPasswordReset } from '@/lib/auth';
import { getEntries, saveEntry, startStudy, getStudy } from '@/lib/notebook';

/**
 * The database layer on whichever engine this run uses: PGlite by default, real Postgres 16 when
 * TEST_DATABASE_URL is set (CI's `postgres` job). Production is Postgres on Railway, so the same
 * assertions run on both and a dialect or driver difference fails CI instead of production.
 */
const ENGINE = process.env.TEST_DATABASE_URL ? 'postgres' : 'pglite';

const tables = async (db: Db) =>
  (
    await db.query<{ t: string }>(
      `SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() ORDER BY 1`,
    )
  ).map((r) => r.t);
const columns = async (db: Db) =>
  (
    await db.query<{ c: string }>(
      `SELECT table_name || '.' || column_name || ':' || data_type AS c FROM information_schema.columns
        WHERE table_schema = current_schema() ORDER BY 1`,
    )
  ).map((r) => r.c);

/** A Db that throws on the first statement matching `pattern`, inside transactions too. */
function failOn(db: Db, pattern: RegExp): Db {
  const wrap = (inner: Db): Db => ({
    query: async (sql, params) => {
      if (pattern.test(sql)) throw new Error(`forced failure: ${pattern}`);
      return inner.query(sql, params);
    },
    exec: (sql) => inner.exec(sql),
    tx: (fn) => inner.tx((t) => fn(wrap(t))),
  });
  return wrap(db);
}

describe(`migrations (${ENGINE})`, () => {
  it('ids are unique and ascending', () => {
    const ids = MIGRATIONS.map((m) => m.id);
    expect(ids).toEqual([...new Set(ids)].sort((a, b) => a - b));
  });

  it('run twice: every migration is safe to re-run and leaves the same schema', async () => {
    const db = await createTestDb();
    const before = { tables: await tables(db), columns: await columns(db) };
    expect(before.tables).toContain('users');

    // A second migrate() is a no-op.
    await migrate(db);
    // Every migration's SQL again, as after a crash between a migration and its bookkeeping row.
    for (const m of MIGRATIONS) await db.exec(m.sql);
    // And the whole chain again from an empty ledger.
    await db.query('DELETE FROM schema_migrations');
    await migrate(db);

    expect(await tables(db)).toEqual(before.tables);
    expect(await columns(db)).toEqual(before.columns);
    const done = (await db.query<{ id: number }>('SELECT id FROM schema_migrations ORDER BY id')).map((r) => Number(r.id));
    expect(done).toEqual(MIGRATIONS.map((m) => m.id));
  });
});

describe(`two copies of the app starting together (${ENGINE})`, () => {
  it('migrate once, in turn', async () => {
    const db = await createTestDb(4);
    const all = await tables(db);
    await db.exec(all.map((t) => `DROP TABLE ${t} CASCADE;`).join(' '));
    await Promise.all([migrate(db), migrate(db), migrate(db)]);
    expect(await tables(db)).toEqual(all);
    expect((await db.query('SELECT id FROM schema_migrations')).length).toBe(MIGRATIONS.length);
  }, 30_000);

  it('a migration that fails leaves nothing half done', async () => {
    const db = await createTestDb();
    await db.exec((await tables(db)).map((t) => `DROP TABLE ${t} CASCADE;`).join(' '));
    await expect(migrate(failOn(db, /INSERT INTO schema_migrations/))).rejects.toThrow(/forced failure/);
    expect(await tables(db)).toEqual([]);
    await migrate(db);
    expect(await tables(db)).toContain('claude_changes');
  }, 30_000);
});

describe(`driver shapes (${ENGINE})`, () => {
  it('returns the JS types the code relies on', async () => {
    const db = await createTestDb();
    const [r] = await db.query<{ n: unknown; at: unknown; d: unknown; b: unknown; j: unknown }>(
      `SELECT count(*)::int AS n, now() AS at, '2026-12-11'::date::text AS d, true AS b, '{"a":1}'::jsonb AS j`,
    );
    expect(typeof r.n).toBe('number');
    expect(r.at).toBeInstanceOf(Date);
    expect(r.d).toBe('2026-12-11');
    expect(r.b).toBe(true);
    expect(r.j).toEqual({ a: 1 });
  });

  it('serial ids come back as numbers', async () => {
    const db = await createTestDb();
    const u = await createUser(db, { email: 'shape@example.org', name: 'Shape', password: 'long enough pw' });
    expect(typeof u.id).toBe('number');
  });
});

describe(`tx() (${ENGINE})`, () => {
  it('commits every write together', async () => {
    const db = await createTestDb();
    const u = await createUser(db, { email: 'tx1@example.org', name: 'Tx', password: 'long enough pw' });
    const out = await tx(db, async (t) => {
      await t.query('INSERT INTO progress (user_id, item_key) VALUES ($1, $2)', [u.id, 'course:1']);
      await t.query('INSERT INTO progress (user_id, item_key) VALUES ($1, $2)', [u.id, 'course:2']);
      return 'done';
    });
    expect(out).toBe('done');
    expect((await db.query('SELECT 1 FROM progress WHERE user_id = $1', [u.id])).length).toBe(2);
  });

  it('rolls every write back when one fails, and rethrows', async () => {
    const db = await createTestDb();
    const u = await createUser(db, { email: 'tx2@example.org', name: 'Tx', password: 'long enough pw' });
    await expect(
      db.tx(async (t) => {
        await t.query('INSERT INTO progress (user_id, item_key) VALUES ($1, $2)', [u.id, 'course:1']);
        await t.query('INSERT INTO no_such_table VALUES (1)');
      }),
    ).rejects.toThrow();
    expect((await db.query('SELECT 1 FROM progress WHERE user_id = $1', [u.id])).length).toBe(0);
    // The connection is still usable afterwards.
    expect((await db.query<{ one: number }>('SELECT 1 AS one'))[0].one).toBe(1);
  });

  it('a tx inside a tx joins the outer one', async () => {
    const db = await createTestDb();
    const u = await createUser(db, { email: 'tx3@example.org', name: 'Tx', password: 'long enough pw' });
    await expect(
      db.tx(async (t) => {
        await t.tx((inner) => inner.query('INSERT INTO progress (user_id, item_key) VALUES ($1, $2)', [u.id, 'course:1']));
        throw new Error('outer fails');
      }),
    ).rejects.toThrow('outer fails');
    expect((await db.query('SELECT 1 FROM progress WHERE user_id = $1', [u.id])).length).toBe(0);
  });
});

describe(`multi-statement writes are all-or-nothing (${ENGINE})`, () => {
  it('createPasswordReset: the old link stays live if the new one cannot be stored', async () => {
    const db = await createTestDb();
    const u = await createUser(db, { email: 'reset1@example.org', name: 'R', password: 'long enough pw' });
    const first = await createPasswordReset(db, u.id, null);
    await expect(createPasswordReset(failOn(db, /INSERT INTO password_resets/), u.id, null)).rejects.toThrow('forced');
    expect(await checkPasswordReset(db, first)).not.toBeNull();
  });

  it('redeemPasswordReset: the link is not spent if the sign-out everywhere fails', async () => {
    const db = await createTestDb();
    const u = await createUser(db, { email: 'reset2@example.org', name: 'R', password: 'long enough pw' });
    await createSession(db, u.id, 'vitest');
    const token = await createPasswordReset(db, u.id, null);
    const [{ password_hash: before }] = await db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [u.id]);
    await expect(redeemPasswordReset(failOn(db, /DELETE FROM sessions/), token, 'a brand new password')).rejects.toThrow('forced');
    expect(await checkPasswordReset(db, token)).not.toBeNull();
    const [{ password_hash: after }] = await db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [u.id]);
    expect(after).toBe(before);
    expect((await db.query('SELECT 1 FROM sessions WHERE user_id = $1', [u.id])).length).toBe(1);
    // And it still works once the database is healthy.
    expect(await redeemPasswordReset(db, token, 'a brand new password')).toBe(u.id);
    expect((await db.query('SELECT 1 FROM sessions WHERE user_id = $1', [u.id])).length).toBe(0);
  });

  it('saveEntry: the answer is not saved if touching the study fails', async () => {
    const db = await createTestDb();
    const u = await createUser(db, { email: 'nb@example.org', name: 'N', password: 'long enough pw' });
    const study = (await startStudy(db, u.id, 'Mark 1:1-8'))!;
    const touched = (await getStudy(db, u.id, study.id))!;
    await expect(saveEntry(failOn(db, /UPDATE notebook_studies/), u.id, study.id, 'observe', 'something I saw')).rejects.toThrow('forced');
    expect(await getEntries(db, u.id, study.id)).toEqual({});
    expect((await getStudy(db, u.id, study.id))!).toEqual(touched);
    expect(await saveEntry(db, u.id, study.id, 'observe', 'something I saw')).toBe(true);
    expect((await getEntries(db, u.id, study.id)).observe).toBe('something I saw');
  });
});

describe(`JSON (${ENGINE})`, () => {
  it('JSON arrives as what it is, even from a query that forgets ::text', async () => {
    const db = await createTestDb();
    const [r] = await db.query<{ a: string; b: string; c: string; back: unknown }>(
      `SELECT jsonb_typeof($1::jsonb) AS a, jsonb_typeof($1::text::jsonb) AS b, jsonb_typeof($2::jsonb) AS c, $1::jsonb AS back`,
      [JSON.stringify(['one', 'two']), JSON.stringify({ one: 1 })],
    );
    expect(r).toEqual({ a: 'array', b: 'array', c: 'object', back: ['one', 'two'] });
  });
});
