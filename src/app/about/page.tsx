import { redirect } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';

export default async function About() {
  redirect(lhref(await getLang(), '/about/what'));
}
