import 'server-only';
import { MIGRATIONS } from './migrations';

/**
 * One tiny query interface over two engines:
 *   - production: real Postgres (Railway), via DATABASE_URL and the `postgres` driver
 *   - local dev and tests: PGlite, an embedded Postgres, so nobody needs a server installed
 *
 * Both speak the same SQL, so there is one set of migrations and no dialect branches.
 * Always pass values as $1, $2 parameters; never interpolate them into the SQL string.
 */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Several statements at once, no parameters. Migrations only. */
  exec(sql: string): Promise<void>;
  /**
   * Runs `fn` in one transaction: every write inside commits together or not at all. Use the `db`
   * it is given for every statement inside (the outer one waits for the transaction to finish, so
   * using it inside would hang). A `tx` inside a `tx` joins the outer transaction.
   */
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

/** Runs `fn` in a transaction on `db`. Same as `db.tx(fn)`; reads better at call sites. */
export const tx = <T,>(db: Db, fn: (db: Db) => Promise<T>): Promise<T> => db.tx(fn);

type PgSql = import('postgres').Sql;
type PgTxSql = import('postgres').TransactionSql;
type PgLite = import('@electric-sql/pglite').PGlite;
type PgLiteTx = import('@electric-sql/pglite').Transaction;

/**
 * A refused write comes back with the whole row in it ("Failing row contains ..."), the values sent, and a bad value
 * quoted in the message. Whoever logs the error would be writing down someone's note. The driver locks some of those
 * fields so they can't be removed: what goes on from here is a new error, with only what is safe to write down.
 */
const SAFE = ['code', 'severity', 'table_name', 'column_name', 'constraint_name', 'table', 'column', 'constraint'];
async function clean<T>(running: PromiseLike<T>): Promise<T> {
  try {
    return await running;
  } catch (e) {
    if (!(e instanceof Error) || !('code' in e)) throw e;
    // Class 22 is a bad value: 'invalid input syntax for type integer: "..."'.
    const message = String(e.code).startsWith('22') ? e.message.replace(/: "[^]*$/, '') : e.message;
    const safe = new Error(message);
    safe.name = e.name;
    safe.stack = e.stack?.replace(e.message, message);
    for (const k of SAFE) if (k in e) Object.assign(safe, { [k]: (e as unknown as Record<string, unknown>)[k] });
    throw safe;
  }
}

/** The postgres.js driver (production, and the CI Postgres job). */
function postgresDb(sql: PgSql): Db {
  const inTx = (t: PgTxSql): Db => {
    const db: Db = {
      query: async <T,>(text: string, params: unknown[] = []) => (await clean(t.unsafe(text, params as never[]))) as unknown as T[],
      exec: async (text: string) => void (await t.unsafe(text).simple()),
      tx: (fn) => fn(db),
    };
    return db;
  };
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await clean(sql.unsafe(text, params as never[]))) as unknown as T[],
    exec: async (text: string) => void (await sql.unsafe(text).simple()),
    tx: async <T,>(fn: (db: Db) => Promise<T>) => (await sql.begin((t) => fn(inTx(t)))) as T,
  };
}

/** PGlite, the embedded Postgres (local dev and tests). */
function pgliteDb(pg: PgLite): Db {
  const inTx = (t: PgLiteTx): Db => {
    const db: Db = {
      query: async <T,>(text: string, params: unknown[] = []) => (await clean(t.query<T>(text, params))).rows,
      exec: async (text: string) => void (await t.exec(text)),
      tx: (fn) => fn(db),
    };
    return db;
  };
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await clean(pg.query<T>(text, params))).rows,
    exec: async (text: string) => void (await pg.exec(text)),
    tx: <T,>(fn: (db: Db) => Promise<T>) => pg.transaction((t) => fn(inTx(t))),
  };
}

// One connection per process. Next can load this module more than once (pages and route handlers
// are bundled separately), and two PGlite instances on one folder don't see each other's writes,
// so locally an API route couldn't see a session made by a page. Keep it on globalThis.
const g = globalThis as unknown as { __encounterDb?: Promise<Db> | null };

/**
 * Production must run on real Postgres. Without this check a missing DATABASE_URL would quietly
 * start an empty embedded database on the container's disk, and every sign-up would be lost on the
 * next deploy. PGLITE_DIR (CI's phone-layout run) or ALLOW_PGLITE=1 (a local `npm start`) opt in.
 */
export function assertProductionDatabase(env: NodeJS.ProcessEnv = process.env): void {
  if (env.DATABASE_URL) return;
  if (env.NODE_ENV !== 'production') return;
  if (env.NEXT_PHASE === 'phase-production-build') return;
  if (env.PGLITE_DIR || env.ALLOW_PGLITE === '1') return;
  throw new Error('DATABASE_URL is not set in production. Set it, or set ALLOW_PGLITE=1 to run on the embedded database on purpose.');
}

/** Which engine this process uses: shown by /api/health. */
export const dbEngine = (env: NodeJS.ProcessEnv = process.env): 'postgres' | 'pglite' => (env.DATABASE_URL ? 'postgres' : 'pglite');

async function connect(): Promise<Db> {
  assertProductionDatabase();
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import('postgres');
    return postgresDb(postgres(url, { max: 10, idle_timeout: 30, prepare: false, onnotice: () => {} }));
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR ?? (process.env.NODE_ENV === 'test' ? undefined : '.data/pglite');
  if (dir) (await import('node:fs')).mkdirSync(dir, { recursive: true });
  return pgliteDb(new PGlite(dir));
}

/**
 * Brings the schema up to date, all or nothing. Two copies of the app can start together during a deploy, so the
 * second waits for the first. A table that stays busy fails the attempt after 10 seconds (the next request tries
 * again) instead of holding up everyone queued behind it.
 */
export async function migrate(db: Db): Promise<void> {
  await db.tx(async (t) => {
    await t.query('SELECT pg_advisory_xact_lock(720517)');
    await t.exec(`SET LOCAL lock_timeout = '10s'`);
    await t.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
    const done = new Set((await t.query<{ id: number }>('SELECT id FROM schema_migrations')).map((r) => r.id));
    for (const m of MIGRATIONS) {
      if (done.has(m.id)) continue;
      // Each migration is still written to be safe to re-run.
      await t.exec(m.sql);
      await t.query('INSERT INTO schema_migrations (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [m.id, m.name]);
    }
  });
}

/**
 * `next build` never opens the database. On Railway the build can't reach Postgres (private
 * network), and the cached public pages (src/lib/public-cache.ts) are prerendered then: anything
 * they read for a signed-out visitor must come from the repo, never from rows. A read that sneaks
 * in fails the build here instead of baking an empty local database into a cached page.
 */
export function assertNotBuilding(env: NodeJS.ProcessEnv = process.env): void {
  if (env.NEXT_PHASE === 'phase-production-build') {
    throw new Error('The database was opened during `next build`. A prerendered page (src/lib/public-cache.ts) must not read rows for a signed-out visitor: move the read behind the signed-in check or out of the page.');
  }
}

/** The shared connection, migrated on first use. */
export function getDb(): Promise<Db> {
  assertNotBuilding();
  // Looked up on every call: two bundles can both load before either one opens the database.
  if (!g.__encounterDb) {
    const opening = connect().then(async (db) => {
      await migrate(db);
      return db;
    });
    g.__encounterDb = opening;
    opening.catch(() => {
      if (g.__encounterDb === opening) g.__encounterDb = null;
    });
  }
  return g.__encounterDb;
}

/**
 * Tests only: a fresh, migrated database. In-memory PGlite by default. With TEST_DATABASE_URL set
 * (CI's Postgres job), a fresh schema on that real Postgres server instead, through the same
 * postgres.js driver and options production uses, so dialect and driver differences fail in CI.
 * `connections` above 1 lets calls really overlap there, for tests about things happening at once
 * (PGlite always takes turns).
 */
export async function createTestDb(connections = 1): Promise<Db> {
  const db = process.env.TEST_DATABASE_URL ? await createPostgresTestDb(process.env.TEST_DATABASE_URL, connections) : await createPgliteTestDb();
  await migrate(db);
  return db;
}

async function createPgliteTestDb(): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  return pgliteDb(new PGlite());
}

async function createPostgresTestDb(url: string, connections: number): Promise<Db> {
  const { default: postgres } = await import('postgres');
  const { randomUUID } = await import('node:crypto');
  const schema = `test_${randomUUID().replace(/-/g, '')}`;
  const admin = postgres(url, { max: 1, onnotice: () => {} });
  await admin.unsafe(`CREATE SCHEMA ${schema}`);
  await admin.end();
  // One connection per test database unless asked: a statement that wrongly skips the transaction's own handle
  // hangs here, as it would in PGlite, instead of passing by luck on a second connection.
  return postgresDb(
    postgres(url, { max: connections, idle_timeout: 2, prepare: false, onnotice: () => {}, connection: { search_path: schema } }),
  );
}
