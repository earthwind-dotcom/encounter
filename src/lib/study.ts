import 'server-only';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import matter from 'gray-matter';
import { readingMinutes } from './content';
import { pick, type Lang } from './i18n';
import type { OutlineModule } from '@/components/lms/types';

/**
 * Reading the Bible Well: the second course. It teaches the inductive method (observe,
 * investigate, interpret, reflect) in plain words, with one worked example carried through every
 * lesson (Mark 2:1–12) while the reader works their own passage in the notebook.
 *
 * Built on the method taught in Introduction to Biblical Languages and Exegesis at Life Pacific
 * College (fall 2017). The lessons are written fresh for Encounter; none of that course's text
 * is reproduced.
 *
 * content/study/lesson-NN.md, with <lang> beside it (lesson-NN.es.md) once translated.
 */
const DIR = path.join(process.cwd(), 'content', 'study');

export type FieldKind = 'line' | 'long' | 'outline';
export interface NotebookField {
  id: string;
  label: string;
  hint?: string;
  kind: FieldKind;
}

export const STUDY_PARTS = {
  start: { badge: '0', en: 'Before you start', es: 'Antes de empezar', q: { en: 'Why read slowly at all?', es: '¿Por qué leer despacio?' } },
  observe: { badge: '1', en: 'Observe', es: 'Observar', q: { en: 'What does it actually say?', es: '¿Qué dice en realidad?' } },
  investigate: { badge: '2', en: 'Investigate', es: 'Investigar', q: { en: 'What would the first readers have heard?', es: '¿Qué habrían oído los primeros lectores?' } },
  interpret: { badge: '3', en: 'Interpret', es: 'Interpretar', q: { en: 'What is it saying, as a whole?', es: '¿Qué está diciendo, en conjunto?' } },
  reflect: { badge: '4', en: 'Reflect', es: 'Reflexionar', q: { en: 'What does it ask of me?', es: '¿Qué me pide a mí?' } },
} as const;
export type StudyPart = keyof typeof STUDY_PARTS;

export interface Lesson {
  n: number;
  part: StudyPart;
  title: string;
  question: string;
  /** The step's name in the method ("Passage observations"). */
  step: string;
  /** Rough time to do the notebook step on your own passage. */
  doTime: string;
  notebook: NotebookField[];
  body: string;
  minutes: number;
  translated: boolean;
}

export const lessonKey = (n: number) => `study:${n}`;
export const EXAMPLE_PASSAGE = 'Mark 2:1–12';

function readLesson(file: string, translated: boolean): Lesson {
  const { data, content } = matter(readFileSync(file, 'utf8'));
  return {
    n: Number(data.n),
    part: data.part as StudyPart,
    title: String(data.title),
    question: String(data.question ?? ''),
    step: String(data.step ?? ''),
    doTime: String(data.doTime ?? ''),
    notebook: ((data.notebook ?? []) as NotebookField[]).map((f) => ({ ...f, kind: (f.kind ?? 'long') as FieldKind })),
    body: content.trim(),
    minutes: readingMinutes(content),
    translated,
  };
}

export const getLessons = cache((lang: Lang = 'en'): Lesson[] => {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => /^lesson-\d+\.md$/.test(f))
    .map((f) => {
      const localized = path.join(DIR, f.replace(/\.md$/, `.${lang}.md`));
      return lang !== 'en' && existsSync(localized) ? readLesson(localized, true) : readLesson(path.join(DIR, f), lang === 'en');
    })
    .sort((a, b) => a.n - b.n);
});

export const getLesson = (n: number, lang: Lang = 'en') => getLessons(lang).find((l) => l.n === n) ?? null;

/** Every notebook field in course order, with the lesson it belongs to. */
export function allFields(lang: Lang = 'en') {
  return getLessons(lang).flatMap((l) => l.notebook.map((f) => ({ ...f, lesson: l })));
}

/** The course in the shape the LMS components take. */
export function studyModules(lang: Lang, done: Set<string>, lessons: Lesson[] = getLessons(lang)): OutlineModule[] {
  return (Object.keys(STUDY_PARTS) as StudyPart[])
    .map((p) => ({
      id: p,
      badge: STUDY_PARTS[p].badge,
      title: pick(STUDY_PARTS[p], lang),
      lessons: lessons
        .filter((l) => l.part === p)
        .map((l) => ({ id: lessonKey(l.n), href: `/study/${l.n}`, n: l.n, title: l.title, done: done.has(lessonKey(l.n)), minutes: l.minutes })),
    }))
    .filter((m) => m.lessons.length);
}
