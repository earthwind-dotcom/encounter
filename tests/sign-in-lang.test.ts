import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createUser, throttle } from '@/lib/auth';
import { LANG_COOKIE, langToRestore } from '@/lib/i18n';

/**
 * Signing in on a browser with no language cookie brings back the language saved on the account
 * (F86, F94): a reader who chose Spanish on their phone gets Spanish on a new laptop.
 * The cookie, when present, is the reader's current choice and wins.
 */

// A cookie jar and request headers the server action reads through next/headers.
const jar = new Map<string, string>();
let acceptLanguage = 'en-US,en;q=0.9';
let db: Db;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () => new Headers({ 'user-agent': 'vitest', 'accept-language': acceptLanguage, 'x-forwarded-for': '203.0.113.9' }),
}));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to });
  },
}));
vi.mock('next/cache', () => ({ refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));

const { signIn, signUp } = await import('@/app/actions');
const { getLang } = await import('@/lib/lang');

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const run = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    if ((e as Error).message !== 'NEXT_REDIRECT') throw e;
  }
};

beforeEach(async () => {
  db = await createTestDb();
  jar.clear();
  acceptLanguage = 'en-US,en;q=0.9';
  throttle.reset();
}, 30_000);

describe('saved language at sign-in', () => {
  it('signs in on a clean cookie and gets the language saved on the account', async () => {
    await createUser(db, { email: 'ana@example.org', name: 'Ana', password: 'long enough pw', lang: 'es' });
    expect(jar.has(LANG_COOKIE)).toBe(false);
    await run(signIn(undefined as never, form({ email: 'ana@example.org', password: 'long enough pw' })));
    expect(jar.get(LANG_COOKIE)).toBe('es');
    // The page language follows, even with an English browser.
    expect(await getLang()).toBe('es');
  });

  it('does not restore Portuguese while it is not offered', async () => {
    await createUser(db, { email: 'bia@example.org', name: 'Bia', password: 'long enough pw', lang: 'pt' });
    await run(signIn(undefined as never, form({ email: 'bia@example.org', password: 'long enough pw' })));
    expect(jar.has(LANG_COOKIE)).toBe(false);
    expect(await getLang()).toBe('en');
  });

  it('leaves a language this browser already chose alone', async () => {
    await createUser(db, { email: 'ana@example.org', name: 'Ana', password: 'long enough pw', lang: 'pt' });
    jar.set(LANG_COOKIE, 'es');
    await run(signIn(undefined as never, form({ email: 'ana@example.org', password: 'long enough pw' })));
    expect(jar.get(LANG_COOKIE)).toBe('es');
  });

  it('sets nothing when the password is wrong', async () => {
    await createUser(db, { email: 'ana@example.org', name: 'Ana', password: 'long enough pw', lang: 'pt' });
    await run(signIn(undefined as never, form({ email: 'ana@example.org', password: 'wrong password' })));
    expect(jar.has(LANG_COOKIE)).toBe(false);
  });

  it('saves the language the reader is seeing at sign-up, browser preference included', async () => {
    acceptLanguage = 'es-MX,es;q=0.9';
    await run(signUp(undefined as never, form({ name: 'Luz', email: 'luz@example.org', password: 'long enough pw', consent: 'on' })));
    const [row] = await db.query<{ lang: string }>("SELECT lang FROM users WHERE email = 'luz@example.org'");
    expect(row.lang).toBe('es');
  });

  it('decides the same way for the Google callback', () => {
    expect(langToRestore(undefined, 'es')).toBe('es');
    expect(langToRestore('es', 'en')).toBeNull();
    expect(langToRestore(undefined, 'pt')).toBeNull();
    expect(langToRestore(undefined, 'xx')).toBeNull();
    expect(langToRestore('garbage', 'es')).toBe('es');
  });
});
