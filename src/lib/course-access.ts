import 'server-only';
import type { Db } from './db';
import { groupTracks } from './cohorts';
import { openTracks, type KindTrack } from './study-tracks';

/** Which of the six kinds-of-writing courses this reader can open (src/lib/study-tracks.ts trackOpen). */
export async function openCourses(
  db: Db | null,
  user: { id: number; role?: string } | null,
  done: ReadonlySet<string>,
  lessons: readonly { n: number; part: string }[],
): Promise<Set<KindTrack>> {
  if (!db || !user) return new Set();
  return openTracks(user, done, lessons, await groupTracks(db, user.id));
}
