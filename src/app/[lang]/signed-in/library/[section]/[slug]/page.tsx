// The signed-in twin of /library/[section]/[slug] (src/lib/public-cache.ts): the same page, rendered per request with
// the reader's session. The proxy sends requests that carry the session cookie here.
export { default, generateMetadata } from '@/app/[lang]/library/[section]/[slug]/page';
export const dynamic = 'force-dynamic';
