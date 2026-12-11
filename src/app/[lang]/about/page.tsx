import { redirect } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export default async function About() {
  redirect(lhref(await getLang(), '/about/what'));
}
