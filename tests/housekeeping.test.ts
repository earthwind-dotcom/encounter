import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createUser, resetPurgeClock } from '@/lib/auth';

/** The daily clean-up: what the privacy page says is deleted goes with nobody signing in and Claude never called. */
let db: Db, broken = false;
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => { if (broken) throw new Error('no database'); return db; } }));
const { DAILY_MS, FIRST_RUN_MS, housekeeping } = await import('@/lib/housekeeping');
const { register } = await import('@/instrumentation');
const g = globalThis as unknown as { __encounterHousekeeping?: boolean };
const env = process.env as Record<string, string | undefined>;

beforeEach(async () => { db = await createTestDb(); broken = false; delete g.__encounterHousekeeping; resetPurgeClock(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); delete env.NEXT_RUNTIME; delete env.NEXT_PHASE; });

const old = async () => {
  const u = await createUser(db, { email: `p${Math.random()}@example.test`, name: 'Ada', password: 'long enough pw', role: 'admin' });
  await db.query(`INSERT INTO claude_calls (user_id, tool, writes, status, created_at) VALUES ($1, 'mark_done', true, 'ok', now() - interval '31 days'), ($1, 'mark_done', true, 'ok', now() - interval '29 days')`, [u.id]);
};
const left = async () => (await db.query('SELECT 1 FROM claude_calls')).length;

describe('the daily clean-up', () => {
  it('starts with the server: soon after, then every day, and only once', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] });
    const query = vi.spyOn(db, 'query');
    const ran = () => vi.waitFor(() => expect(query.mock.calls.some(([s]) => /DELETE FROM claude_calls/.test(s))).toBe(true));
    env.NEXT_RUNTIME = 'nodejs';
    await register();
    await register();
    expect(vi.getTimerCount()).toBe(2);
    await vi.advanceTimersByTimeAsync(FIRST_RUN_MS - 1);
    expect(query).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await ran();
    query.mockClear();
    resetPurgeClock();
    await vi.advanceTimersByTimeAsync(DAILY_MS);
    await ran();
  });

  it('deletes what is past 30 days and keeps the rest', async () => {
    await old();
    await housekeeping();
    expect(await left()).toBe(1);
  });

  it('stays out of the build and the edge runtime', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] });
    await register();
    env.NEXT_RUNTIME = 'nodejs';
    env.NEXT_PHASE = 'phase-production-build';
    await register();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a database that is away doesn’t take the server down', async () => {
    broken = true;
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(housekeeping()).resolves.toBeUndefined();
    expect(said).toHaveBeenCalled();
  });
});
