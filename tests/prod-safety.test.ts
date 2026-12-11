import { describe, expect, it } from 'vitest';
import { assertProductionDatabase, dbEngine } from '@/lib/db';

const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;

describe('production database guard', () => {
  it('refuses to start production on the embedded database', () => {
    expect(() => assertProductionDatabase(env({ NODE_ENV: 'production' }))).toThrow(/DATABASE_URL/);
  });
  it('allows production with a real database', () => {
    expect(() => assertProductionDatabase(env({ NODE_ENV: 'production', DATABASE_URL: 'postgres://x' }))).not.toThrow();
  });
  it('allows the embedded database when opted in, during build, and outside production', () => {
    expect(() => assertProductionDatabase(env({ NODE_ENV: 'production', PGLITE_DIR: '/tmp/x' }))).not.toThrow();
    expect(() => assertProductionDatabase(env({ NODE_ENV: 'production', ALLOW_PGLITE: '1' }))).not.toThrow();
    expect(() => assertProductionDatabase(env({ NODE_ENV: 'production', NEXT_PHASE: 'phase-production-build' }))).not.toThrow();
    expect(() => assertProductionDatabase(env({ NODE_ENV: 'development' }))).not.toThrow();
  });
  it('names the engine', () => {
    expect(dbEngine(env({ DATABASE_URL: 'postgres://x' }))).toBe('postgres');
    expect(dbEngine(env({}))).toBe('pglite');
  });
});
