import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createUser } from '@/lib/auth';
import { getLessons, STUDY_PARTS } from '@/lib/study';
import { getFamilies } from '@/lib/word-families';
import { getPassage, parseRefs } from '@/lib/bible';
import {
  currentStudy,
  deleteStudy,
  getEntries,
  getStudy,
  isFieldId,
  listStudies,
  MAX_ENTRY,
  MAX_STUDIES,
  normalizePassage,
  resumeStudy,
  saveEntry,
  startStudy,
  SUGGESTED_PASSAGES,
} from '@/lib/notebook';

/** Reading the Bible Well: the editorial rules, the lesson shape, and the private notebook. */
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'content/study');
const files = readdirSync(DIR).filter((f) => f.endsWith('.md'));
const lessons = getLessons('en');

describe('Reading the Bible Well: content', () => {
  it('has nineteen lessons numbered in order, each in a known part', () => {
    expect(lessons.map((l) => l.n)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    for (const l of lessons) expect(Object.keys(STUDY_PARTS), `lesson ${l.n}`).toContain(l.part);
  });
  it('keeps the four movements in order', () => {
    const order = Object.keys(STUDY_PARTS);
    const parts = lessons.map((l) => order.indexOf(l.part));
    expect([...parts].sort((a, b) => a - b)).toEqual(parts);
  });
  it('uses no em dashes', () => {
    for (const f of files) expect(readFileSync(path.join(DIR, f), 'utf8'), f).not.toMatch(/—/);
  });
  it('uses only the five confidence labels', () => {
    const allowed = /^(consensus|strong majority|debated|our read)(:|$)/;
    for (const f of files) {
      const text = readFileSync(path.join(DIR, f), 'utf8');
      for (const m of text.matchAll(/\*\[([^\]]+)\]\*/g)) expect(m[1], `${f}: ${m[0]}`).toMatch(allowed);
    }
  });
  it('gives every lesson a question, a step name and a worked example on Mark 2:1–12', () => {
    for (const l of lessons) {
      expect(l.question.length, `lesson ${l.n}`).toBeGreaterThan(10);
      expect(l.step, `lesson ${l.n}`).not.toBe('');
      if (l.n > 1) expect(l.body, `lesson ${l.n}`).toMatch(/^## Worked example/m);
      expect(l.body, `lesson ${l.n}`).toMatch(/^## Watch out for/m);
    }
  });
  it('gives every notebook field a unique, valid id and a label', () => {
    const ids = lessons.flatMap((l) => l.notebook.map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of lessons) {
      expect(l.notebook.length, `lesson ${l.n}`).toBeGreaterThan(0);
      for (const f of l.notebook) {
        expect(isFieldId(f.id), f.id).toBe(true);
        expect(f.label, f.id).not.toBe('');
        expect(['line', 'long', 'outline']).toContain(f.kind);
      }
    }
  });
  it('ends the course on an open door', () => {
    expect(lessons.at(-1)!.body).toMatch(/## Where this leaves you/);
  });
  it('links only to pages that exist', () => {
    const routes = new Set(['/course', '/talk', '/study', '/study/words', '/questions', '/library', '/study/families', ...getFamilies().map((f) => `/study/families/${f.slug}`), ...lessons.map((l) => `/study/${l.n}`)]);
    for (const f of files) {
      for (const m of readFileSync(path.join(DIR, f), 'utf8').matchAll(/\]\((\/[^)\s#]*)/g)) expect(routes.has(m[1]), `${f} -> ${m[1]}`).toBe(true);
    }
  });
  it('puts lessons 15 to 19 in Kinds of writing, each with its own worked passage', () => {
    const kinds = lessons.filter((l) => l.part === 'kinds');
    expect(kinds.map((l) => l.n)).toEqual([15, 16, 17, 18, 19]);
    for (const l of kinds) {
      expect(l.example, `lesson ${l.n}`).not.toBe('Mark 2:1–12');
      expect(l.body, `lesson ${l.n}`).toMatch(/^## Worked example: /m);
      expect(l.body, `lesson ${l.n}`).toMatch(/To go further:/);
    }
    for (const l of lessons.filter((x) => x.part !== 'kinds')) expect(l.example).toBe('Mark 2:1–12');
  });
  it('can show every suggested passage, and every worked example, from the WEB', () => {
    for (const ref of [...new Set(lessons.map((l) => l.example)), ...SUGGESTED_PASSAGES.map((p) => p.ref)]) {
      const [r] = parseRefs(ref);
      expect(r, ref).toBeTruthy();
      expect(getPassage(r).length, ref).toBeGreaterThan(3);
    }
  });
});

describe('the study notebook', () => {
  let db: Db;
  let me: number;
  let other: number;
  beforeEach(async () => {
    db = await createTestDb();
    me = (await createUser(db, { email: 'me@example.com', name: 'Me', password: 'long enough password' })).id;
    other = (await createUser(db, { email: 'them@example.com', name: 'Them', password: 'long enough password' })).id;
  });

  it('normalizes typed references', () => {
    expect(normalizePassage('  Mark 4:35-41 ')).toBe('Mark 4:35–41');
    expect(normalizePassage(42)).toBe('');
  });

  it('starts a study, saves and clears answers', async () => {
    const s = (await startStudy(db, me, 'Mark 4:35–41'))!;
    expect(s.passage).toBe('Mark 4:35–41');
    expect(await saveEntry(db, me, s.id, 'obs-who', 'Jesus asleep in the stern (4:38)')).toBe(true);
    expect(await saveEntry(db, me, s.id, 'obs-who', 'Jesus asleep on a cushion (4:38)')).toBe(true);
    expect(await getEntries(db, me, s.id)).toEqual({ 'obs-who': 'Jesus asleep on a cushion (4:38)' });
    expect((await getStudy(db, me, s.id))!.filled).toBe(1);
    await saveEntry(db, me, s.id, 'obs-who', '   ');
    expect(await getEntries(db, me, s.id)).toEqual({});
  });

  it('refuses bad field names', async () => {
    const s = (await startStudy(db, me, 'Mark 4:35–41'))!;
    expect(await saveEntry(db, me, s.id, 'Bad Field', 'x')).toBe(false);
    expect(await saveEntry(db, me, s.id, "x'; drop table", 'x')).toBe(false);
  });

  it('refuses an answer past the limit instead of cutting it short', async () => {
    const s = (await startStudy(db, me, 'Mark 4:35–41'))!;
    expect(await saveEntry(db, me, s.id, 'obs-who', 'kept')).toBe(true);
    expect(await saveEntry(db, me, s.id, 'obs-who', 'x'.repeat(MAX_ENTRY + 1))).toBe(false);
    expect(await getEntries(db, me, s.id)).toEqual({ 'obs-who': 'kept' });
    expect(await saveEntry(db, me, s.id, 'obs-who', 'x'.repeat(MAX_ENTRY))).toBe(true);
  });

  it('keeps every notebook private to its owner', async () => {
    const s = (await startStudy(db, me, 'Mark 4:35–41'))!;
    await saveEntry(db, me, s.id, 'obs-who', 'mine');
    expect(await getStudy(db, other, s.id)).toBeNull();
    expect(await getEntries(db, other, s.id)).toEqual({});
    expect(await saveEntry(db, other, s.id, 'obs-who', 'theirs')).toBe(false);
    expect(await resumeStudy(db, other, s.id)).toBe(false);
    expect(await deleteStudy(db, other, s.id)).toBe(false);
    expect(await getEntries(db, me, s.id)).toEqual({ 'obs-who': 'mine' });
  });

  it('treats the most recently touched study as current, and deletes cleanly', async () => {
    const a = (await startStudy(db, me, 'Mark 4:35–41'))!;
    const b = (await startStudy(db, me, 'Mark 10:46–52'))!;
    expect((await currentStudy(db, me))!.id).toBe(b.id);
    await resumeStudy(db, me, a.id);
    expect((await currentStudy(db, me))!.id).toBe(a.id);
    await saveEntry(db, me, a.id, 'obs-who', 'x');
    expect(await deleteStudy(db, me, a.id)).toBe(true);
    expect((await listStudies(db, me)).map((s) => s.id)).toEqual([b.id]);
    expect((await db.query('SELECT 1 FROM notebook_entries WHERE study_id = $1', [a.id])).length).toBe(0);
  });

  it('caps how many studies one person can start', async () => {
    for (let i = 0; i < MAX_STUDIES; i++) expect(await startStudy(db, me, `Mark ${i + 1}:1–5`)).not.toBeNull();
    expect(await startStudy(db, me, 'Mark 16:1–8')).toBeNull();
  });
});

describe('Reading the Bible Well in Spanish and Portuguese', () => {
  it('names every lesson in the reader’s language, so an index never mixes languages', async () => {
    const { getLessons } = await import('@/lib/study');
    const en = getLessons('en');
    for (const lang of ['es', 'pt'] as const) {
      const local = getLessons(lang);
      expect(local.map((l) => l.n)).toEqual(en.map((l) => l.n));
      for (const l of local) {
        const e = en.find((x) => x.n === l.n)!;
        expect(l.title, `${lang} ${l.n}`).not.toBe(e.title);
        expect(l.question, `${lang} ${l.n}`).not.toBe(e.question);
        expect(l.step, `${lang} ${l.n}`).not.toBe(e.step);
        expect(l.translated, `${lang} ${l.n}`).toBe(l.n >= 15); // part two is translated; part one not yet
      }
    }
  });
});

describe('counted words', () => {
  it('says "1 question" and "2 questions" in every language', async () => {
    const { countLabel, QUESTION_WORD } = await import('@/lib/i18n');
    expect(countLabel(1, QUESTION_WORD, 'en')).toBe('1 question');
    expect(countLabel(2, QUESTION_WORD, 'en')).toBe('2 questions');
    expect(countLabel(1, QUESTION_WORD, 'es')).toBe('1 pregunta');
    expect(countLabel(1, QUESTION_WORD, 'pt')).toBe('1 pergunta');
  });
});
