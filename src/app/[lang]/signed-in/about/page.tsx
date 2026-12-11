// The signed-in twin of /about (src/lib/public-cache.ts): the same page, rendered per request with
// the reader's session. The proxy sends requests that carry the session cookie here.
export { default } from '@/app/[lang]/about/page';
export const dynamic = 'force-dynamic';
