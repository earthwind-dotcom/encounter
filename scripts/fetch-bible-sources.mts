/**
 * Downloads the word-study datasets listed in content/bible/sources.json into .dev/bible-sources
 * (ignored by git) and checks each file's SHA-256. A changed checksum stops the run: the upstream
 * file was updated, so update the checksum in sources.json on purpose, rebuild, and review the diff.
 *
 * Run: npm run bible:fetch
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

interface Source { id: string; file?: string; url: string; sha256?: string; fetch?: boolean }

const ROOT = process.cwd();
const OUT = path.join(ROOT, '.dev/bible-sources');
const { sources } = JSON.parse(readFileSync(path.join(ROOT, 'content/bible/sources.json'), 'utf8')) as { sources: Source[] };
mkdirSync(OUT, { recursive: true });

const sha = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');
let failed = false;
for (const s of sources) {
  if (s.fetch === false || !s.file || !s.sha256) continue;
  const dest = path.join(OUT, s.file);
  if (existsSync(dest) && sha(readFileSync(dest)) === s.sha256) {
    console.log(`ok      ${s.id} (cached)`);
    continue;
  }
  const res = await fetch(s.url, { headers: { 'user-agent': 'encounter-bible-data' } });
  if (!res.ok) {
    console.error(`FAILED  ${s.id}: HTTP ${res.status} from ${s.url}`);
    failed = true;
    continue;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const got = sha(buf);
  if (got !== s.sha256) {
    console.error(`CHANGED ${s.id}: expected ${s.sha256}, got ${got}. Upstream updated; review before accepting.`);
    writeFileSync(`${dest}.new`, buf);
    failed = true;
    continue;
  }
  writeFileSync(dest, buf);
  console.log(`ok      ${s.id} (${(buf.length / 1e6).toFixed(1)} MB)`);
}
if (failed) process.exit(1);
