import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';

const g = globalThis as unknown as { __encounterDb?: Promise<unknown> | null };
const dir = mkdtempSync(path.join(tmpdir(), 'encounter-db-'));

afterEach(() => {
  vi.unstubAllEnvs();
  g.__encounterDb = null;
  rmSync(dir, { recursive: true, force: true });
});

// Pages and API routes are bundled apart, so this file is loaded more than once in one server. Both copies can load
// before either is used, and two PGlite databases on one folder don't see each other's writes.
it('two copies of the module, both loaded before the first use, share one database', async () => {
  vi.stubEnv('DATABASE_URL', '');
  vi.stubEnv('PGLITE_DIR', dir);
  g.__encounterDb = null;
  const page = await import('@/lib/db');
  vi.resetModules();
  const route = await import('@/lib/db');
  expect(route.getDb).not.toBe(page.getDb);
  const [a, b] = await Promise.all([page.getDb(), route.getDb()]);
  expect(a).toBe(b);
});
