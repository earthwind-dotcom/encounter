import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, beforeEach } from 'vitest';
import { createTestDb, migrate } from '@/lib/db';
import { MIGRATIONS } from '@/lib/migrations';
import { BEACON_EVENTS, doneEvent, isBot, isMeasureEvent, lastWeeks, measureItem, MEASURE_EVENTS, NEVER_COUNTED, rate, viewItem, weekOf } from '@/lib/measures';
import { beaconThrottle, measuresSummary, recordMeasure } from '@/lib/measures-server';
import { homeNudge } from '@/lib/learner-home';
import { NUDGE_COPY } from '@/lib/nudge-copy';
import { LANGS } from '@/lib/i18n';

/**
 * Honest measures (F226 F227 F232): anonymous daily counts only, and never a tally of faith.
 * The "never counted" tests are the point of this file: if any of them fails, the change that broke
 * it is counting something Encounter promised not to count (ROADMAP "Measures", decision P3).
 */

// Every name that would count an answer, a decision or a private message. None may ever be stored.
const FORBIDDEN = [
  'stage_set', 'stage_ready', 'stage_following', 'stage_not_for_me', 'offer_yes', 'offer_no', 'said_yes', 'said_no', 'answer',
  'decision', 'decided', 'follow_started', 'ready_to_start', 'following', 'conversion', 'prayed', 'believed', 'committed',
  'baptism', 'talk_request', 'talk_topic', 'conversation_requested', 'message_sent', 'note_saved', 'reflection_saved', 'first_impression', 'vote_yes',
];

describe('the closed list of events', () => {
  it('has no event that sounds like an answer, a decision or Talk', () => {
    for (const e of MEASURE_EVENTS) expect(NEVER_COUNTED.test(e), e).toBe(false);
  });
  it('refuses every forbidden name', () => {
    for (const f of FORBIDDEN) {
      expect(NEVER_COUNTED.test(f), f).toBe(true);
      expect(isMeasureEvent(f), f).toBe(false);
    }
  });
  it('lets the browser report only views, starts and read-to-end', () => {
    expect([...BEACON_EVENTS].sort()).toEqual(['lesson_started', 'page_view', 'read_to_end', 'session_started']);
  });
  it('matches the CHECK in migration 13 exactly', () => {
    const sql = MIGRATIONS.find((m) => m.id === 13)!.sql;
    const listed = [...sql.match(/name IN \(([^)]*)\)/)![1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(listed.sort()).toEqual([...MEASURE_EVENTS].sort());
  });
});

describe('migration 13: measure_counts', () => {
  it('has no column that could identify a person, and can run twice', async () => {
    const db = await createTestDb();
    const m13 = MIGRATIONS.find((m) => m.id === 13)!;
    await db.exec(m13.sql);
    await db.exec(m13.sql);
    await migrate(db);
    const cols = (await db.query<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_name = 'measure_counts' AND table_schema = current_schema()`)).map((c) => c.column_name).sort();
    expect(cols).toEqual(['count', 'day', 'item_key', 'lang', 'name']);
    // No foreign key to users, so a count survives account deletion and can't be joined to anyone.
    const fks = await db.query(`SELECT 1 FROM pg_constraint WHERE conrelid = 'measure_counts'::regclass AND contype = 'f'`);
    expect(fks).toHaveLength(0);
  });

  it('refuses a forbidden event even when written straight to the database', async () => {
    const db = await createTestDb();
    for (const f of ['stage_set', 'offer_yes', 'talk_topic']) {
      await expect(db.query(`INSERT INTO measure_counts (day, name, item_key, lang, count) VALUES ('2026-12-01', $1, 'x', 'en', 1)`, [f])).rejects.toThrow();
    }
  });
});

describe('recordMeasure', () => {
  beforeEach(() => beaconThrottle.reset());

  it('adds one to the day’s counter and never stores who', async () => {
    const db = await createTestDb();
    expect(await recordMeasure(db, 'session_done', 'course:3', 'es', '2026-12-08')).toBe(true);
    expect(await recordMeasure(db, 'session_done', 'course:3', 'es', '2026-12-08')).toBe(true);
    expect(await recordMeasure(db, 'page_view', '/questions/hell?src=ig', 'pt', '2026-12-08')).toBe(true);
    const rows = await db.query<{ name: string; item_key: string; lang: string; count: number }>('SELECT name, item_key, lang, count FROM measure_counts ORDER BY name');
    expect(rows).toEqual([
      { name: 'page_view', item_key: 'questions/hell', lang: 'pt', count: 1 },
      { name: 'session_done', item_key: 'course:3', lang: 'es', count: 2 },
    ]);
  });

  it('stores nothing for a forbidden event, a bad item, or a private page', async () => {
    const db = await createTestDb();
    for (const f of FORBIDDEN) expect(await recordMeasure(db, f, 'course:1', 'en')).toBe(false);
    expect(await recordMeasure(db, 'session_done', 'stage:ready', 'en')).toBe(false);
    expect(await recordMeasure(db, 'read_to_end', 'library:roots/x', 'en')).toBe(false);
    for (const p of ['/you', '/account', '/talk', '/facilitate/measures', '/follow', '/follow/threshold', '/api/m']) {
      expect(await recordMeasure(db, 'page_view', p, 'en'), p).toBe(false);
    }
    expect(await db.query('SELECT 1 FROM measure_counts')).toHaveLength(0);
  });
});

describe('normalizing what is counted', () => {
  it('keeps pages coarse and drops anything typed', () => {
    expect(viewItem('/')).toBe('home');
    expect(viewItem('/course/03')).toBe('course/3');
    expect(viewItem('/study/12#notebook')).toBe('study/12');
    expect(viewItem('/questions/hell?src=ig-hell')).toBe('questions/hell');
    expect(viewItem('/search?q=my+secret')).toBe('search');
    expect(viewItem('/study/words?ref=John+3')).toBe('study');
    expect(viewItem('/library/roots/agape')).toBe('library');
    expect(viewItem('/somewhere-else')).toBe('other');
    expect(viewItem('https://evil.example/')).toBeNull();
    expect(viewItem(42)).toBeNull();
  });
  it('accepts only content keys for the other events', () => {
    expect(measureItem('read_to_end', 'question:following-day-to-day')).toBe('question:following-day-to-day');
    expect(measureItem('practice_checkin', 'practice:breath-prayer')).toBe('practice:breath-prayer');
    expect(measureItem('session_started', 'study:2')).toBeNull();
    expect(measureItem('lesson_done', 'study:2')).toBe('study:2');
  });
  it('knows which "done" counts as what', () => {
    expect(doneEvent('course:4')).toBe('session_done');
    expect(doneEvent('study:4')).toBe('lesson_done');
    expect(doneEvent('question:hell')).toBeNull();
    expect(doneEvent('follow:threshold')).toBeNull();
  });
  it('skips bots and link previews', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBot('facebookexternalhit/1.1')).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1')).toBe(false);
  });
  it('hides a rate under five', () => {
    expect(rate(3, 4)).toBeNull();
    expect(rate(3, 6)).toBe(50);
    expect(rate(9, 6)).toBe(100);
  });
  it('buckets by Monday weeks', () => {
    expect(weekOf('2026-12-13')).toBe('2026-12-07'); // a Sunday
    expect(weekOf('2026-12-07')).toBe('2026-12-07');
    expect(lastWeeks('2026-12-11', 3)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
  });
  it('throttles one address without storing it', () => {
    beaconThrottle.reset();
    let ok = 0;
    for (let i = 0; i < 200; i++) if (beaconThrottle.allow('1.2.3.4', 1000)) ok++;
    expect(ok).toBe(120);
    expect(beaconThrottle.allow('1.2.3.4', 1000 + 11 * 60_000)).toBe(true);
  });
});

describe('measuresSummary', () => {
  it('builds weeks, the course funnel, read-to-end per question and the language split', async () => {
    const db = await createTestDb();
    const add = async (n: number, ...a: [string, string, string, string]) => {
      for (let i = 0; i < n; i++) await recordMeasure(db, ...a);
    };
    await add(6, 'page_view', '/questions/hell', 'en', '2026-12-08');
    await add(2, 'page_view', '/questions/hell', 'es', '2026-12-09');
    await add(4, 'read_to_end', 'question:hell', 'en', '2026-12-09');
    await add(3, 'session_started', 'course:1', 'en', '2026-12-01');
    await add(2, 'session_done', 'course:1', 'en', '2026-12-10');
    await add(1, 'lesson_done', 'study:1', 'pt', '2026-12-10');
    const m = await measuresSummary(db, '2026-12-11', 4);
    expect(m.weeks).toEqual(['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']);
    expect(m.weekly.page_view).toEqual([0, 0, 0, 8]);
    expect(m.weekly.session_started).toEqual([0, 0, 3, 0]);
    expect(m.weekly.lesson_done).toEqual([0, 0, 0, 1]);
    expect(m.funnel).toEqual([{ n: 1, views: 0, started: 3, end: 0, done: 2 }]);
    expect(m.questions).toEqual([{ slug: 'hell', views: 8, end: 4 }]);
    expect(m.langs).toEqual({ en: 6, es: 2, pt: 0 });
  });
});

describe('the code never records a forbidden event', () => {
  // Scan the app for every place a measure is recorded or sent, and check each literal name.
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f)) files.push(p);
    }
  };
  walk(join(__dirname, '..', 'src'));
  const src = files.map((f) => [f, readFileSync(f, 'utf8')] as const);

  it('uses only listed event names at every call site', () => {
    const names: string[] = [];
    for (const [, s] of src) {
      for (const m of s.matchAll(/recordMeasure\(\s*[a-z]+\s*,\s*'([^']+)'/g)) names.push(m[1]);
      for (const m of s.matchAll(/\bsend\('([^']+)'/g)) names.push(m[1]);
      for (const m of s.matchAll(/<MeasureOnce\s+event="([^"]+)"/g)) names.push(m[1]);
    }
    expect(names.length).toBeGreaterThan(3);
    for (const n of names) {
      expect(isMeasureEvent(n), n).toBe(true);
      expect(NEVER_COUNTED.test(n), n).toBe(false);
    }
  });

  it('never records a measure from the stage, offer or Talk code', () => {
    for (const [f, s] of src) {
      if (/stage|journey|offer|follow|talk/i.test(f) && !/measure/.test(f)) expect(s.includes('recordMeasure'), f).toBe(false);
    }
    const actions = readFileSync(join(__dirname, '..', 'src', 'app', 'actions.ts'), 'utf8');
    for (const fn of ['setStage', 'clearStageAction', 'requestConversation', 'saveNote', 'saveNotebookEntry']) {
      const body = actions.slice(actions.indexOf(`export async function ${fn}(`)).split('\nexport ')[0];
      expect(body.includes('recordMeasure'), fn).toBe(false);
    }
  });
});

describe('the in-app nudge', () => {
  it('waits a couple of days, then says when, and stops after six weeks', () => {
    expect(homeNudge(null, 4, '2026-12-11')).toBeNull();
    expect(homeNudge({ n: 3, day: '2026-12-10' }, 4, '2026-12-11')).toBeNull();
    expect(homeNudge({ n: 3, day: '2026-12-08' }, 4, '2026-12-11')).toMatchObject({ when: 'days', days: 3, lastN: 3, nextN: 4, key: '3:2026-12-08' });
    expect(homeNudge({ n: 3, day: '2026-12-01' }, 4, '2026-12-11')?.when).toBe('lastWeek');
    expect(homeNudge({ n: 3, day: '2026-11-20' }, null, '2026-12-11')?.when).toBe('while');
    expect(homeNudge({ n: 3, day: '2026-10-01' }, 4, '2026-12-11')).toBeNull();
  });
  it('has every line in all three languages, and promises no email', () => {
    for (const [k, v] of Object.entries(NUDGE_COPY)) for (const l of LANGS) expect(v[l], `${k}.${l}`).toBeTruthy();
    expect(NUDGE_COPY.private.en).toMatch(/No email/);
  });
});
