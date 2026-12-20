import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createUser } from '@/lib/auth';
import { courseOrder, getLessons, isKindPart, isWholeStepPart, KIND_PARTS, MOVES, STEPPED_KIND_PARTS, STUDY_PARTS } from '@/lib/study';
import { pickUp } from '@/lib/last-visited';
import { homeProgress } from '@/lib/learner-home';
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
  it('numbers every lesson once, 1 to N with no gaps, each in a known part, placed 1 to N in course order', () => {
    expect([...lessons.map((l) => l.n)].sort((a, b) => a - b)).toEqual(Array.from({ length: lessons.length }, (_, i) => i + 1));
    expect(lessons.map((l) => l.pos)).toEqual(Array.from({ length: lessons.length }, (_, i) => i + 1));
    for (const l of lessons) expect(Object.keys(STUDY_PARTS), `lesson ${l.n}`).toContain(l.part);
  });
  it('keeps the parts in order', () => {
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
  it('makes each kind of writing a part that walks the four steps in order, starting from its old lesson', () => {
    const first: Record<(typeof STEPPED_KIND_PARTS)[number], number> = { law: 15, story: 16, parable: 17, poetry: 18, letter: 19 };
    for (const k of STEPPED_KIND_PARTS) {
      const inPart = lessons.filter((l) => l.part === k);
      // Its old lesson stays its first, Observe, so links and saved progress keep working.
      expect(inPart[0]?.n, k).toBe(first[k]);
      expect(inPart.map((l) => l.move), k).toEqual(MOVES.slice(0, inPart.length));
      // New steps take new numbers, never an old one.
      for (const l of inPart.slice(1)) expect(l.n, `${k} ${l.move}`).toBeGreaterThanOrEqual(20);
      for (const l of inPart) {
        expect(l.example, `lesson ${l.n}`).not.toBe('Mark 2:1–12');
        expect(l.body, `lesson ${l.n}`).toMatch(/^## Worked example: /m);
        expect(l.body, `lesson ${l.n}`).toMatch(/^## Watch out for/m);
      }
      expect(inPart[0].body, `lesson ${inPart[0].n}`).toMatch(/To go further:/);
    }
    for (const l of lessons.filter((x) => !isKindPart(x.part))) {
      expect(l.example).toBe('Mark 2:1–12');
      expect(l.move, `lesson ${l.n}`).toBeUndefined();
    }
  });
  it('walks Law in four lessons: 15, 20, 21, 22', () => {
    expect(lessons.filter((l) => l.part === 'law').map((l) => [l.n, l.move])).toEqual([
      [15, 'observe'],
      [20, 'investigate'],
      [21, 'interpret'],
      [22, 'reflect'],
    ]);
  });
  it('walks Story in four lessons: 16, 23, 24, 25', () => {
    expect(lessons.filter((l) => l.part === 'story').map((l) => [l.n, l.move])).toEqual([
      [16, 'observe'],
      [23, 'investigate'],
      [24, 'interpret'],
      [25, 'reflect'],
    ]);
  });
  it('walks Parable in four lessons: 17, 26, 27, 28', () => {
    expect(lessons.filter((l) => l.part === 'parable').map((l) => [l.n, l.move])).toEqual([
      [17, 'observe'],
      [26, 'investigate'],
      [27, 'interpret'],
      [28, 'reflect'],
    ]);
  });
  it('walks Poetry in four lessons: 18, 29, 30, 31', () => {
    expect(lessons.filter((l) => l.part === 'poetry').map((l) => [l.n, l.move])).toEqual([
      [18, 'observe'],
      [29, 'investigate'],
      [30, 'interpret'],
      [31, 'reflect'],
    ]);
  });
  it('walks Letter in four lessons: 19, 32, 33, 34', () => {
    expect(lessons.filter((l) => l.part === 'letter').map((l) => [l.n, l.move])).toEqual([
      [19, 'observe'],
      [32, 'investigate'],
      [33, 'interpret'],
      [34, 'reflect'],
    ]);
    expect(lessons.at(-1)!.n).toBe(34);
  });
  it('reads the prophets in a part between Poetry and Letter: six lessons in the order of their history, not their numbers', () => {
    // F14: new ids from 35, so no saved key (study:NN) or field id changes meaning.
    expect(KIND_PARTS).toContain('prophecy');
    expect([...STEPPED_KIND_PARTS].sort()).toEqual(KIND_PARTS.filter((k) => !isWholeStepPart(k)).sort());
    const parts = Object.keys(STUDY_PARTS);
    expect(parts.indexOf('prophecy')).toBe(parts.indexOf('poetry') + 1);
    expect(parts.indexOf('letter')).toBe(parts.indexOf('prophecy') + 1);
    const inPart = lessons.filter((l) => l.part === 'prophecy');
    expect(inPart.map((l) => [l.n, l.example])).toEqual([
      [35, 'Amos 5:18–24'],
      [37, 'Jeremiah 1:4–19'],
      [38, 'Jeremiah 31:27–37'],
      [39, 'Isaiah 52:13–53:12'],
      [36, 'Daniel 7:1–28'],
      [40, 'Revelation 4:1–5:14'],
    ]);
    const lastPoem = lessons.filter((l) => l.part === 'poetry').at(-1)!;
    expect(inPart[0].pos).toBe(lastPoem.pos + 1);
    expect(lessons.find((l) => l.n === 19)!.pos).toBe(inPart.at(-1)!.pos + 1);
    for (const l of inPart) {
      expect(isWholeStepPart(l.part)).toBe(true);
      // Each walks all four steps on one passage, so it has no single step of its own.
      expect(l.move, `lesson ${l.n}`).toBeUndefined();
      for (const h of ['The idea', 'How to do it', 'Watch out for']) expect(l.body, `lesson ${l.n}`).toMatch(new RegExp(`^## ${h}`, 'm'));
      expect(l.body, `lesson ${l.n}`).toMatch(/^## Worked example: /m);
      for (const step of ['Observe', 'Investigate', 'Interpret', 'Reflect']) expect(l.body, `lesson ${l.n} ${step}`).toMatch(new RegExp(`\\*\\*${step}\\.\\*\\*`));
      expect(l.body, `lesson ${l.n}`).toMatch(/To go further:/);
    }
    expect(inPart[0].notebook.map((f) => f.id)).toEqual(['prophet-passage', 'prophet-setting', 'prophet-charge', 'prophet-hope', 'prophet-now']);
    // Daniel 7 pays off lesson 8's long worked example on "Son of Man".
    expect(inPart.find((l) => l.n === 36)!.body).toMatch(/\(\/study\/8\)/);
    expect(lessons.find((l) => l.n === 8)!.body).toMatch(/Daniel 7:13/);
  });
  it('keeps every notebook field a reader could have saved before the split, so no answer is lost', () => {
    // The field ids of lessons 15 to 19 as published (2026-11-30). An answer is stored by field id,
    // so a field may move to another step of its kind but must never disappear.
    const before = 'law-passage law-before law-value law-now story-passage story-repeat story-narrator story-point parable-passage parable-audience parable-twist parable-you poem-passage poem-pairs poem-images poem-shape letter-passage letter-situation letter-question letter-flow'.split(' ');
    const ids = new Set(lessons.flatMap((l) => l.notebook.map((f) => f.id)));
    for (const id of before) expect(ids.has(id), id).toBe(true);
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

/** Which lessons have a Spanish twin (lesson-NN.es.md): all of them since F76 (2026-12-11). */
const ES_TRANSLATED = (n: number) => n >= 1;

describe('Reading the Bible Well in Spanish and Portuguese', () => {
  it('gives every translated lesson a Spanish twin with the same shape, notebook ids and step', () => {
    const es = getLessons('es');
    expect(es.every((l) => l.translated), 'every lesson is in Spanish').toBe(true);
    for (const e of lessons.filter((l) => ES_TRANSLATED(l.n))) {
      const file = `lesson-${String(e.n).padStart(2, '0')}.es.md`;
      expect(files, file).toContain(file);
      const l = es.find((x) => x.n === e.n)!;
      expect(l.translated, file).toBe(true);
      expect([l.part, l.move], file).toEqual([e.part, e.move]);
      // Same ids and kinds in the same order, so answers saved in one language open in the other.
      expect(l.notebook.map((f) => [f.id, f.kind]), file).toEqual(e.notebook.map((f) => [f.id, f.kind]));
      for (const f of l.notebook) expect(f.label, `${file} ${f.id}`).not.toBe('');
      expect(l.step, file).not.toBe('');
      expect(l.step, file).not.toBe(e.step);
      expect(l.doTime, file).not.toBe(e.doTime);
      // The worked passage is the same passage, named in Spanish.
      const where = (ref: string) => { const r = parseRefs(ref)[0]; return r && [r.book, r.from, r.to]; };
      expect(where(l.example), file).toEqual(where(e.example));
      if (e.body.match(/^## Worked example/m)) expect(l.body, file).toMatch(/^## Ejemplo resuelto/m);
      expect(l.body, file).toMatch(/^## (Ten c|C)uidado con/m);
      expect(l.body, file).not.toMatch(/^## (The idea|How to do it|Worked example|Watch out for)/m);
    }
  });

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
        expect(l.translated, `${lang} ${l.n}`).toBe(lang === 'es' ? ES_TRANSLATED(l.n) : l.n >= 15); // Portuguese: part two only
        expect([l.part, l.move, l.pos], `${lang} ${l.n}`).toEqual([e.part, e.move, e.pos]);
        expect(l.notebook.map((f) => f.id), `${lang} ${l.n}`).toEqual(e.notebook.map((f) => f.id));
      }
    }
  });
});

describe('course order and progress (kinds of writing as mini-courses)', () => {
  const order = lessons.map((l) => l.n);
  it('sorts by part, then step, then number, whatever order the files come in', () => {
    const shuffled = [
      { n: 21, part: 'law' as const, move: 'interpret' as const },
      { n: 16, part: 'story' as const, move: 'observe' as const },
      { n: 15, part: 'law' as const, move: 'observe' as const },
      { n: 14, part: 'reflect' as const },
      { n: 20, part: 'law' as const, move: 'investigate' as const },
    ];
    expect(courseOrder(shuffled).map((l) => [l.n, l.pos])).toEqual([[14, 1], [15, 2], [20, 3], [21, 4], [16, 5]]);
  });
  it('shows lesson 20 as the sixteenth lesson, right after 15', () => {
    const l20 = lessons.find((l) => l.n === 20)!;
    expect(l20.pos).toBe(16);
    expect(order[order.indexOf(15) + 1]).toBe(20);
  });
  it('sends a reader who finished lesson 15 on to 20, not 16', () => {
    const done = new Set(Array.from({ length: 15 }, (_, i) => `study:${i + 1}`));
    const last = { itemKey: 'study:15', step: null, updatedAt: '2026-12-11' };
    expect(pickUp(last, done, { course: 13, study: order })).toMatchObject({ mode: 'next', itemKey: 'study:20', href: '/study/20' });
    // No visit recorded: the first open lesson in course order.
    expect(pickUp(undefined, done, { course: 13, study: order })).toMatchObject({ mode: 'next', itemKey: 'study:20' });
  });
  it('keeps old progress valid: study:15 to study:19 still count, and so do the new lessons', () => {
    const p = homeProgress(['study:15', 'study:19', 'study:20', 'study:99'], { course: 13, study: order });
    expect(p.study.done).toBe(3);
    expect(p.study.total).toBe(lessons.length);
  });
  it('resumes a lesson that is open, and walks on from the last one when a visit points past the course', () => {
    expect(pickUp({ itemKey: 'study:21', step: null, updatedAt: '' }, new Set(), { course: 13, study: order })).toMatchObject({ mode: 'resume', href: '/study/21' });
    expect(pickUp({ itemKey: 'study:99', step: null, updatedAt: '' }, new Set(['study:1']), { course: 13, study: order })).toMatchObject({ mode: 'next', itemKey: 'study:2' });
  });
});

describe('worked passages in every language', () => {
  it('can open each lesson’s worked passage from its Spanish or Portuguese name', () => {
    for (const lang of ['es', 'pt'] as const) {
      for (const l of getLessons(lang)) {
        const [r] = parseRefs(l.example);
        expect(r, `${lang} ${l.n}: ${l.example}`).toBeTruthy();
        expect(getPassage(r).length, `${lang} ${l.n}`).toBeGreaterThan(3);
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
