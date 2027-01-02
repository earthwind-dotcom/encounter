/**
 * Turns off the second sign-in step for an admin who has lost their phone and their recovery codes. Run it on the
 * server, where DATABASE_URL is set (docs/OPS.md, "Second sign-in step"):
 *
 *   npm run second-step:reset -- person@example.org          says what it would do
 *   npm run second-step:reset -- person@example.org --yes    does it
 */
import postgres from 'postgres';
import { resetSecondStep } from '../src/lib/second-step-reset.ts';

type Db = Parameters<typeof resetSecondStep>[0];
const [email, yes] = process.argv.slice(2);
if (!email || !email.includes('@') || (yes !== undefined && yes !== '--yes')) {
  console.log('Usage: npm run second-step:reset -- person@example.org [--yes]');
  process.exit(email === '--help' ? 0 : 1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL isn’t set. Run this on the server.');
  process.exit(1);
}
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
try {
  const rollback = new Error('only looking');
  let out = '';
  await sql
    .begin(async (t) => {
      const db: Db = { query: async (text, params = []) => (await t.unsafe(text, params as never[])) as never, exec: async (text) => void (await t.unsafe(text)), tx: (fn) => fn(db) };
      out = await resetSecondStep(db, email);
      if (!yes) throw rollback;
    })
    .catch((e: unknown) => {
      if (e !== rollback) throw e;
    });
  if (out === 'no_account') console.log('No account has that email. Nothing changed.');
  else if (out === 'not_on') console.log('That account doesn’t have the second step on. Nothing changed.');
  else if (!yes) console.log('That account has the second step on. Add --yes to turn it off, sign them out everywhere and disconnect their Claude. Nothing changed yet.');
  else console.log('Done. The second step is off for that account, and it is signed out everywhere. They sign in with their password or Google and set it up again.');
  process.exitCode = out === 'reset' ? 0 : 1;
} finally {
  await sql.end();
}
