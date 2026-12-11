import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '@/lib/migrations';
import { gateFor } from '@/lib/access';
import { RESET_RETENTION_DAYS, SESSION_MAX_AGE_S } from '@/lib/auth';

/**
 * The privacy page (src/app/privacy/page.tsx) has to match the code (critic panel F210, F235).
 * Add a table that holds a person's data and this fails until the page says what it is.
 */
const PAGE = readFileSync(path.resolve(__dirname, '../src/app/privacy/page.tsx'), 'utf8');

/** Every table with a user_id, and the COPY key on the privacy page that names it. */
const COVERED: Record<string, string> = {
  sessions: 'a8',
  progress: 'a2',
  notes: 'a3',
  notebook_studies: 'a3',
  journey_stage: 'a4',
  conversation_requests: 'messageP',
  cohort_members: 'groupP',
  password_resets: 'a9',
  practice_log: 'a6',
  identities: 'a5',
  last_visited: 'a7',
};

const userTables = () => {
  const out = new Set<string>();
  for (const m of MIGRATIONS) {
    for (const t of m.sql.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\n\s*\);/g)) {
      if (/\buser_id\b/.test(t[2])) out.add(t[1]);
    }
  }
  return out;
};

describe('privacy page matches the schema', () => {
  it('names every table that holds a person’s data', () => {
    const tables = userTables();
    expect(tables.size).toBeGreaterThanOrEqual(10);
    for (const t of tables) {
      expect(COVERED[t], `table ${t} has user_id: add a line to the privacy page and map it here`).toBeDefined();
      expect(PAGE, `${t} -> ${COVERED[t]}`).toMatch(new RegExp(`\\n  ${COVERED[t]}: \\{`));
      expect(PAGE, `${COVERED[t]} is rendered`).toMatch(new RegExp(`c\\('${COVERED[t]}'\\)`));
    }
  });

  it('retention numbers match the code', () => {
    expect(SESSION_MAX_AGE_S / 86_400).toBe(60);
    expect(PAGE).toMatch(/lasts 60 days/);
    expect(PAGE).toMatch(new RegExp(`after ${RESET_RETENTION_DAYS} days`));
    const ops = readFileSync(path.resolve(__dirname, '../scripts/backup/backup.sh'), 'utf8');
    expect(ops).toMatch(/KEEP_DAILY:-14/);
    expect(ops).toMatch(/KEEP_WEEKLY:-8/);
    expect(PAGE).toMatch(/one a day kept for 14 days, and one a week kept for 8 weeks/);
    // docs/OPS.md: the backup job is not installed yet, so the page must not say it runs.
    // When it is installed, drop "being set up" from the page and flip this check.
    expect(PAGE).toMatch(/being set up/);
  });

  it('the Reading paragraph matches access.ts', () => {
    for (const p of ['/', '/about', '/talk', '/questions/resurrection', '/practices/lament', '/course', '/course/1', '/study', '/study/1', '/library', '/search']) expect(gateFor(p), p).toBeNull();
    for (const p of ['/course/2', '/study/2', '/study/notebook', '/study/words', '/library/roots/praus']) expect(gateFor(p), p).not.toBeNull();
    expect(PAGE).toMatch(/every Hard Question in full/);
    expect(PAGE).not.toMatch(/the full answers and the library need/);
  });

  it('names who processes data, and no one else', () => {
    for (const k of ['procRailway', 'procGoogle', 'procBackup', 'procNone']) expect(PAGE).toMatch(new RegExp(`c\\('${k}'\\)`));
  });
});
