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
}

// One connection per process. Next can load this module more than once (pages and route handlers
// are bundled separately), and two PGlite instances on one folder don't see each other's writes,
// so locally an API route couldn't see a session made by a page. Keep it on globalThis.
const g = globalThis as unknown as { __encounterDb?: Promise<Db> | null };
let dbPromise: Promise<Db> | null = g.__encounterDb ?? null;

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
    const sql = postgres(url, { max: 10, idle_timeout: 30, prepare: false, onnotice: () => {} });
    return {
      query: async <T,>(text: string, params: unknown[] = []) =>
        (await sql.unsafe(text, params as never[])) as unknown as T[],
      exec: async (text: string) => void (await sql.unsafe(text).simple()),
    };
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR ?? (process.env.NODE_ENV === 'test' ? undefined : '.data/pglite');
  if (dir) (await import('node:fs')).mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir);
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows,
    exec: async (text: string) => void (await pg.exec(text)),
  };
}

export async function migrate(db: Db): Promise<void> {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await db.query<{ id: number }>('SELECT id FROM schema_migrations')).map((r) => r.id));
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    // Each migration is written to be safe to re-run, so a crash between the two statements is harmless.
    await db.exec(m.sql);
    await db.query('INSERT INTO schema_migrations (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [m.id, m.name]);
  }
}

/** The shared connection, migrated on first use. */
export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = connect().then(async (db) => {
      await migrate(db);
      return db;
    });
    g.__encounterDb = dbPromise;
    dbPromise.catch(() => {
      dbPromise = null;
      g.__encounterDb = null;
    });
  }
  return dbPromise;
}

/** Tests only: a fresh in-memory database. */
export async function createTestDb(): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  const db: Db = {
    query: async <T,>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows,
    exec: async (text: string) => void (await pg.exec(text)),
  };
  await migrate(db);
  return db;
}
