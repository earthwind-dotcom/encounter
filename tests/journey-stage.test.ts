import { beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, migrate, type Db } from '@/lib/db';
import { createUser } from '@/lib/auth';
import { MIGRATIONS } from '@/lib/migrations';
import { clearStage, JOURNEY_STAGES, saveStage } from '@/lib/journey';
import { CHECK_IN_HREF, FIRST_PRACTICES, STAGE_COPY, STAGE_OPTIONS } from '@/lib/stage-copy';
import { getPractice } from '@/lib/practices';
import { LANGS } from '@/lib/i18n';

/** The private "where are you" answer: the wider CHECK (migration 11), clearing it, and its words. */
const m11 = MIGRATIONS.find((m) => m.id === 11)!;
const checks = (db: Db) =>
  db.query<{ conname: string; def: string }>(
    `SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid = 'journey_stage'::regclass AND contype = 'c'`,
  );

describe('migration 11: journey_stage CHECK', () => {
  it('replaces the inline CHECK by its default name and can run twice', async () => {
    const db = await createTestDb(); // ran 1..11 once
    await db.exec(m11.sql); // second run of the same SQL
    await db.exec(m11.sql); // and a third, for good measure
    await migrate(db); // the runner skips it as done
    const cs = await checks(db);
    expect(cs).toHaveLength(1); // the old four-value constraint is gone, not stacked
    expect(cs[0].conname).toBe('journey_stage_stage_check');
    for (const s of JOURNEY_STAGES) expect(cs[0].def).toContain(`'${s}'`);
  });

  it('works on a database that stopped at migration 10', async () => {
    const db = await createTestDb();
    // Put the table back as migration 3 left it, then let the runner apply 11 again.
    await db.exec(`ALTER TABLE journey_stage DROP CONSTRAINT journey_stage_stage_check;
      ALTER TABLE journey_stage ADD CHECK (stage IN ('curious', 'exploring', 'ready', 'following'));
      DELETE FROM schema_migrations WHERE id = 11;`);
    expect((await checks(db))[0].conname).toBe('journey_stage_stage_check'); // Postgres' default name
    await migrate(db);
    await migrate(db);
    const cs = await checks(db);
    expect(cs).toHaveLength(1);
    expect(cs[0].def).toContain("'taking_space'");
  });

  it('accepts the six answers and nothing else', async () => {
    const db = await createTestDb();
    const { id } = await createUser(db, { email: 'c@example.test', name: 'C', password: 'long enough password' });
    for (const s of JOURNEY_STAGES) await db.query('INSERT INTO journey_stage (user_id, stage) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET stage = EXCLUDED.stage', [id, s]);
    await expect(db.query(`UPDATE journey_stage SET stage = 'no' WHERE user_id = $1`, [id])).rejects.toThrow();
  });
});

describe('saving and clearing a stage', () => {
  let db: Db;
  let a: number;
  const stageOf = async (u: number) => (await db.query<{ stage: string }>('SELECT stage FROM journey_stage WHERE user_id = $1', [u]))[0]?.stage ?? null;
  const requests = async () => (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM conversation_requests'))[0].n;
  beforeEach(async () => {
    db = await createTestDb();
    a = (await createUser(db, { email: 'a@example.test', name: 'A', password: 'long enough password' })).id;
  });

  it('saves every answer, overwriting the last one', async () => {
    for (const s of JOURNEY_STAGES) {
      expect(await saveStage(db, a, s)).toBe(true);
      expect(await stageOf(a)).toBe(s);
    }
  });

  it('refuses unknown answers', async () => {
    expect(await saveStage(db, a, 'saved')).toBe(false);
    expect(await saveStage(db, a, '')).toBe(false);
    expect(await stageOf(a)).toBeNull();
  });

  it('"rather not say" deletes the row', async () => {
    await saveStage(db, a, 'following');
    await clearStage(db, a);
    expect(await db.query('SELECT 1 FROM journey_stage WHERE user_id = $1', [a])).toHaveLength(0);
    await clearStage(db, a); // clearing nothing is fine
  });

  it('never writes to conversation_requests: only the /talk form does', async () => {
    for (const s of JOURNEY_STAGES) await saveStage(db, a, s);
    await clearStage(db, a);
    expect(await requests()).toBe(0);
  });
});

describe('stage copy', () => {
  it('has an option for every stage, in every language', () => {
    expect(STAGE_OPTIONS.map((o) => o.id).sort()).toEqual([...JOURNEY_STAGES].sort());
    for (const o of STAGE_OPTIONS) for (const l of LANGS) expect(o.label[l] && o.hint[l]).toBeTruthy();
    for (const [k, v] of Object.entries(STAGE_COPY)) for (const l of LANGS) expect(v[l], `${k}.${l}`).toBeTruthy();
  });

  it('follows the editorial rules: no em dashes', () => {
    const all = JSON.stringify([STAGE_OPTIONS, STAGE_COPY, FIRST_PRACTICES]);
    expect(all).not.toMatch(/—/);
  });

  it('names real practices by their real titles', () => {
    for (const p of FIRST_PRACTICES) for (const l of LANGS) expect(getPractice(p.slug, l)?.title, `${p.slug}.${l}`).toBe(p.title[l]);
  });

  it('opts in to the follow topic on /talk', () => {
    expect(CHECK_IN_HREF).toBe('/talk?topic=follow');
  });
});
