import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { LexiconNotesSchema } from './schemas';
import type { LexiconNote } from './lexicon-note-copy';

/**
 * "Watch out" notes for about ten words people commonly misread (F25): the root fallacy, every
 * meaning at once, reading a later meaning back in. content/lexicon-notes.json, in EN/ES/PT, each
 * tied to a real verse that uses the word and carrying one of the five confidence labels. Parsed
 * with the schema, so a typo fails the build.
 */
const FILE = path.join(process.cwd(), 'content', 'lexicon-notes.json');

let byStrong: Map<string, LexiconNote> | null = null;
export function lexiconNotes(): Map<string, LexiconNote> {
  if (!byStrong) {
    byStrong = new Map();
    for (const { strong, ...note } of LexiconNotesSchema.parse(JSON.parse(readFileSync(FILE, 'utf8')))) for (const s of strong) byStrong.set(s, note);
  }
  return byStrong;
}

export const getLexiconNote = (strong: string): LexiconNote | null => lexiconNotes().get(strong) ?? null;
