import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '@/lib/migrations';
import { gateFor } from '@/lib/access';
import { CLAUDE_RETENTION_DAYS } from '@/lib/connector/oauth';
import { RESET_RETENTION_DAYS, SESSION_MAX_AGE_S } from '@/lib/auth';

/**
 * The privacy page (src/app/[lang]/privacy/page.tsx) has to match the code (critic panel F210, F235).
 * Add a table that holds a person's data and this fails until the page says what it is.
 */
const PAGE = readFileSync(path.resolve(__dirname, '../src/app/[lang]/privacy/page.tsx'), 'utf8');

/** Every table that says whose a row is, and the COPY key on the privacy page that names it. */
const COVERED: Record<string, string> = {
  sessions: 'a8',
  progress: 'a2',
  notes: 'a3',
  notebook_studies: 'a3',
  journey_stage: 'a4',
  conversation_requests: 'messageP',
  cohort_members: 'groupP',
  // Co-leaders and the register (migration 16): GROUP_PRIVACY says leaders keep a register only they see.
  cohort_leaders: 'groupP',
  cohort_attendance: 'groupP',
  password_resets: 'a9',
  practice_log: 'a6',
  identities: 'a5',
  last_visited: 'a7',
  edit_suggestions: 'suggestP',
  // Group forums (migration 19). forum_moderation holds no user_id (the admin who hid a post): forumReportP says so.
  forum_posts: 'forumP',
  forum_reads: 'forumP',
  forum_reports: 'forumReportP',
  // Claude for admins (migration 17): connections and codes are the admin's own; a change can hold a group's register.
  claude_connections: 'procClaude',
  claude_used_tokens: 'procClaude',
  oauth_codes: 'procClaude',
  claude_calls: 'procClaude',
  activity: 'a10',
  // The second sign-in step for admins (migration 21).
  second_steps: 'a11',
  recovery_codes: 'a11',
};

const userTables = () => {
  const out = new Set<string>();
  for (const m of MIGRATIONS) {
    for (const t of m.sql.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\n\s*\);/g)) {
      if (/\b(user_id|actor_id|subject_id)\b/.test(t[2])) out.add(t[1]);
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
      expect(PAGE, `${t} -> ${COVERED[t]}`).toMatch(new RegExp(`\\n  ${COVERED[t]}: (\\{|GROUP_PRIVACY,)`));
      expect(PAGE, `${COVERED[t]} is rendered`).toMatch(new RegExp(`c\\('${COVERED[t]}'\\)`));
    }
  });

  it('retention numbers match the code', () => {
    expect(SESSION_MAX_AGE_S / 86_400).toBe(60);
    expect(PAGE).toMatch(/lasts 60 days/);
    expect(PAGE).toMatch(new RegExp(`after ${RESET_RETENTION_DAYS} days`));
    expect(PAGE).toMatch(new RegExp(`so it can be undone, for ${CLAUDE_RETENTION_DAYS} days`));
    // scripts/backup/backup.sh keeps the newest 14 daily and 8 weekly copies: about two months. Said twice, in each language.
    const script = readFileSync(path.resolve(__dirname, '../scripts/backup/backup.sh'), 'utf8');
    expect(script).toMatch(/KEEP_DAILY:-14/);
    expect(script).toMatch(/KEEP_WEEKLY:-8/);
    for (const says of [/backup copies for up to about two months/g, /hasta por unos dos meses/g, /por até cerca de dois meses/g]) expect(PAGE.match(says)).toHaveLength(2);
    expect(PAGE).not.toMatch(/no backup copies|no separate copies/);
    expect(PAGE).not.toMatch(/being set up|en preparación|em preparação|Planned|Previsto|once they’re running|cuando funcionen|quando estiverem funcionando/i);
  });

  it('the Reading paragraph matches access.ts', () => {
    for (const p of ['/', '/about', '/talk', '/questions/resurrection', '/practices/lament', '/course', '/course/1', '/study', '/study/1', '/library', '/search']) expect(gateFor(p), p).toBeNull();
    for (const p of ['/course/2', '/study/2', '/study/notebook', '/study/words', '/library/roots/praus']) expect(gateFor(p), p).not.toBeNull();
    expect(PAGE).toMatch(/every Hard Question in full/);
    expect(PAGE).not.toMatch(/the full answers and the library need/);
  });

  it('names who processes data, and no one else', () => {
    for (const k of ['procRailway', 'procGoogle', 'procCloudflare', 'procClaude', 'procBackup', 'procNone']) expect(PAGE).toMatch(new RegExp(`c\\('${k}'\\)`));
  });

  it('says everything Claude can be shown about a person, in all three languages', () => {
    const [en, es, pt] = ['en', 'es', 'pt'].map((l) => PAGE.match(new RegExp(`procClaude: \\{[\\s\\S]*?\\n    ${l}: '([^']+)'`))![1]);
    // list_learners and learner_progress, then talk_requests (src/lib/connector/tools/read.ts).
    for (const [copy, says] of [
      [en, ['name and email', 'when you joined', 'last active', 'marked done', 'groups', 'attendance', 'when and where they meet', 'admin’s own notes', 'suggested', 'topic', 'language', 'date', 'replied', 'want to follow Jesus, or that you just want to talk, Claude sees only “other.”', '30 days']],
      [es, ['nombre y correo', 'cuándo te uniste', 'activo por última vez', 'marcaste como hecho', 'grupos', 'asistencia', 'cuándo y dónde se reúnen', 'del propio administrador', 'sugeriste', 'tema', 'idioma', 'fecha', 'respondimos', 'quieres seguir a Jesús, o que solo quieres platicar, Claude solo ve «otro»', '30 días']],
      [pt, ['nome e e-mail', 'quando você entrou', 'ativo pela última vez', 'marcou como feito', 'grupos', 'presença', 'quando e onde se reúnem', 'do próprio administrador', 'sugeriu', 'tema', 'idioma', 'data', 'respondemos', 'quer seguir Jesus, ou que só quer conversar, o Claude vê apenas “outro”', '30 dias']],
    ] as const) for (const s of says) expect(copy).toContain(s);
  });
});
