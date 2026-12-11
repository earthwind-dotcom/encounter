// The signed-in twin of /course/[n] (src/lib/public-cache.ts): the same page, rendered per request with
// the reader's session. The proxy sends requests that carry the session cookie here.
export { default, generateMetadata } from '@/app/[lang]/course/[n]/page';
export const dynamic = 'force-dynamic';
