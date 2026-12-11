/**
 * npm run i18n:stamp: records which English a Spanish or Portuguese twin was translated from (F240).
 * Run it after you bring a translation up to date with its English; check:content then stops
 * listing the twin as stale, and readers stop seeing the "English was updated" note.
 *
 *   npm run i18n:stamp -- content/questions/hell.es.md   stamp these twins (files or folders)
 *   npm run i18n:stamp -- --unstamped                     stamp only twins that have no hash yet
 *
 * Never stamp a twin you haven't checked against its English: the stamp says "this is current".
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { englishOf, sourceHash, TWIN_RE, withSourceHash } from '../src/lib/source-hash.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const unstampedOnly = args.includes('--unstamped');
const targets = args.filter((a) => !a.startsWith('--')).map((a) => path.resolve(a));
if (!targets.length && !unstampedOnly) {
  console.log('Name the translations to stamp (npm run i18n:stamp -- content/questions/hell.es.md), or pass --unstamped.');
  process.exit(1);
}

const twins: string[] = [];
const collect = (p: string) => {
  if (statSync(p).isDirectory()) for (const f of readdirSync(p).sort()) collect(path.join(p, f));
  else if (TWIN_RE.test(p)) twins.push(p);
};
// Every <slug>.es.md / <slug>.pt.md under content/ (the Library keeps its languages inside one HTML file).
for (const t of targets.length ? targets : [path.join(ROOT, 'content')]) collect(t);

let n = 0;
for (const file of twins) {
  const raw = readFileSync(file, 'utf8');
  if (unstampedOnly && matter(raw).data.source_hash) continue;
  const en = englishOf(file)!;
  let enRaw: string;
  try {
    enRaw = readFileSync(en, 'utf8');
  } catch {
    console.log(`skip  ${path.relative(ROOT, file)}: no English original`);
    continue;
  }
  const next = withSourceHash(raw, sourceHash(enRaw));
  if (next !== raw) {
    writeFileSync(file, next);
    n++;
    console.log(`stamped  ${path.relative(ROOT, file)}`);
  }
}
console.log(`i18n:stamp: ${n} file(s) stamped, ${twins.length - n} already current or skipped.`);
