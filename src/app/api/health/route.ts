import { dbEngine, getDb } from '@/lib/db';
import { emailEnabled } from '@/lib/email';
import { MIGRATIONS } from '@/lib/migrations';

export const dynamic = 'force-dynamic';

/**
 * Railway's health check and the uptime monitor's target: the app is up, the database answers,
 * and every migration this build knows about has been applied. Nothing secret is returned.
 */
export async function GET() {
  const expected = Math.max(...MIGRATIONS.map((m) => m.id));
  try {
    const db = await getDb();
    const [row] = await db.query<{ latest: number | null }>('SELECT max(id)::int AS latest FROM schema_migrations');
    const latest = row?.latest ?? 0;
    const ok = latest === expected;
    return Response.json(
      { ok, db: dbEngine(), migrations: { latest, expected }, email: emailEnabled() },
      { status: ok ? 200 : 503, headers: { 'cache-control': 'no-store' } },
    );
  } catch (err) {
    console.error('health check failed:', err);
    return Response.json({ ok: false, db: dbEngine(), migrations: { latest: null, expected } }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
