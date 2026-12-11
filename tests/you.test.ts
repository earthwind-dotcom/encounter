import { describe, expect, it } from 'vitest';
import { createTestDb } from '@/lib/db';
import { exportFileName, filterWritings, mergeWritings, pageNotes, pgDate, studyAnswers, writingsToMarkdown, type Writing } from '@/lib/you';
import { isYouRoute } from '@/lib/shell-routes';

const describe1 = (k: string) => ({ title: k === 'question:hell' ? 'Is hell real?' : k, href: `/x/${k}` });
const field = (id: string) => (id === 'obs-who' ? { label: 'Who is in the scene?', lessonN: 3 } : undefined);

describe('the You page notebook', () => {
  it('merges page notes and study answers, newest first, leaving out blank ones', () => {
    const w = mergeWritings(
      [
        { item_key: 'question:hell', body: 'Hard one.', updated_at: '2026-12-01 10:00:00+00' },
        { item_key: 'course:2', body: '   ', updated_at: '2026-12-09 10:00:00+00' },
      ],
      [{ study_id: 7, passage: 'Mark 4:35–41', field: 'obs-who', body: 'The disciples, Jesus asleep.', updated_at: '2026-12-05 10:00:00+00' }],
      describe1,
      field,
    );
    expect(w.map((x) => x.key)).toEqual(['a:7:obs-who', 'n:question:hell']);
    expect(w[0]).toMatchObject({ kind: 'study', context: 'Mark 4:35–41 · Who is in the scene?', href: '/study/3#notebook' });
    expect(w[1]).toMatchObject({ kind: 'page', context: 'Is hell real?' });
  });

  it('falls back to the study itself for a field that no longer exists', () => {
    const [w] = mergeWritings([], [{ study_id: 4, passage: 'Mark 1', field: 'gone', body: 'x', updated_at: '2026-12-05' }], describe1, field);
    expect(w.href).toBe('/study/notebook?s=4');
  });

  it('filters by kind and by every word, ignoring case and accents', () => {
    const items = [
      { kind: 'page' as const, context: 'Sesión 3', body: 'El corazón endurecido' },
      { kind: 'study' as const, context: 'Mark 4', body: 'The storm and the boat' },
    ];
    expect(filterWritings(items, 'CORAZON')).toHaveLength(1);
    expect(filterWritings(items, 'storm boat')).toHaveLength(1);
    expect(filterWritings(items, 'storm corazon')).toHaveLength(0);
    expect(filterWritings(items, 'mark')).toHaveLength(1);
    expect(filterWritings(items, '', 'study')).toEqual([items[1]]);
    expect(filterWritings(items, '  ')).toHaveLength(2);
  });

  it('reads Postgres timestamps, including the two-digit zone', () => {
    expect(pgDate('2026-12-10 20:15:31.5+00').toISOString()).toBe('2026-12-10T20:15:31.500Z');
    expect(pgDate('2026-12-10 20:15:31-07').toISOString()).toBe('2026-12-11T03:15:31.000Z');
    expect(pgDate('2026-12-10').toISOString()).toBe('2026-12-10T00:00:00.000Z');
  });

  it('lights You for /you', () => {
    expect(isYouRoute('/you')).toBe(true);
    expect(isYouRoute('/young')).toBe(false);
  });
});

describe('the Markdown export', () => {
  const items: Writing[] = [
    { key: 'n:q', kind: 'page', context: 'Is hell real?', href: '/questions/hell', body: 'First line\n\nSecond', at: '2026-12-01 10:00:00+00' },
    { key: 'a:1:f', kind: 'study', context: '# Mark 4\nsneaky', href: '/study/3#notebook', body: 'Answer', at: '2026-12-02 10:00:00+00' },
  ];
  const now = new Date('2026-12-10T12:00:00Z');

  it('writes a title, the page notes, then the study, with links back', () => {
    const md = writingsToMarkdown(items, { lang: 'en', name: 'Ruth', origin: 'https://example.test', now });
    expect(md.startsWith('# My Encounter notes\n')).toBe(true);
    expect(md).toContain('Ruth · Exported December 10, 2026');
    expect(md.indexOf('## Notes on pages')).toBeLessThan(md.indexOf('## Study notebook'));
    expect(md).toContain('https://example.test/questions/hell');
    expect(md).toContain('First line\n\nSecond');
    expect(md).toContain('Last edited: December 1, 2026');
    expect(md.endsWith('\n')).toBe(true);
    expect(md).not.toContain('Invalid Date');
  });

  it('never lets typed text break a heading', () => {
    const md = writingsToMarkdown(items, { lang: 'en', name: 'Ruth', origin: '', now });
    expect(md).toContain('### \\# Mark 4 sneaky');
  });

  it('speaks the reader’s language, and says so when there is nothing yet', () => {
    const md = writingsToMarkdown([], { lang: 'es', name: 'Ana', origin: '', now });
    expect(md).toContain('# Mis notas de Encounter');
    expect(md).toContain('Todavía no has escrito nada.');
    expect(md).not.toMatch(/—/);
  });

  it('names the file by date, in plain ASCII', () => {
    expect(exportFileName(now)).toBe('encounter-notes-2026-12-10.md');
  });
});

describe('reading only their own writing', () => {
  it('returns one member’s notes and answers, never another’s', async () => {
    const db = await createTestDb();
    const ids: number[] = [];
    for (const e of ['a@example.test', 'b@example.test']) {
      const [u] = await db.query<{ id: number }>("INSERT INTO users (email, name, password_hash) VALUES ($1, 'x', 'x') RETURNING id", [e]);
      ids.push(u.id);
    }
    const [a, b] = ids;
    await db.query("INSERT INTO notes (user_id, item_key, body) VALUES ($1, 'course:1', 'mine'), ($2, 'course:1', 'theirs')", [a, b]);
    const [s] = await db.query<{ id: number }>("INSERT INTO notebook_studies (user_id, passage) VALUES ($1, 'Mark 1') RETURNING id", [b]);
    await db.query("INSERT INTO notebook_entries (study_id, field, body) VALUES ($1, 'obs-who', 'their answer')", [s.id]);
    expect((await pageNotes(db, a)).map((n) => n.body)).toEqual(['mine']);
    expect(await studyAnswers(db, a)).toEqual([]);
    expect((await studyAnswers(db, b)).map((x) => x.body)).toEqual(['their answer']);
  });
});
