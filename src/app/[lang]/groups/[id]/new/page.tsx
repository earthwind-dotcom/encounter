import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { CrisisHelp } from '@/components/crisis-help';
import { StartForm, type LessonGroup } from '@/components/forum/forms';
import { WhoReads } from '@/components/forum/parts';
import { requireForum } from '@/lib/forum-page';
import { FORUM } from '@/lib/forum-copy';
import { LIMITS, cleanLine } from '@/lib/forum-text';
import { GROUP_COURSES } from '@/lib/group-course';
import { groupUnits } from '@/lib/group-units';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { pick } from '@/lib/i18n';

/** Start a conversation. Crisis help and who will read it come before the form, as on Talk. */
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ title?: string; item?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(FORUM.newTitle, await getLang()), robots: { index: false, follow: false } };
}

export default async function NewThread({ params, searchParams }: Props) {
  const { id: raw } = await params;
  const { access } = await requireForum(raw, `/groups/${raw}/new`);
  const { group } = access;
  if (group.archived) notFound();
  const lang = await getLang();
  const sp = await searchParams;
  // Whatever the group's course holds, in its own order: nothing here names a course.
  const unit = pick(GROUP_COURSES[group.course].unit, lang);
  const lessons: LessonGroup[] = [];
  for (const u of groupUnits(group.course, lang)) {
    const at = lessons.find((g) => g.id === u.section.id) ?? lessons[lessons.push({ id: u.section.id, title: u.section.title, items: [] }) - 1];
    at.items.push({ key: u.key, label: `${unit} ${u.pos}: ${u.title}` });
  }
  const item = lessons.some((g) => g.items.some((i) => i.key === sp.item)) ? sp.item : undefined;
  return (
    <div className="shell pb-16">
      <PageHeader crumb={{ href: lhref(lang, `/groups/${group.id}`), label: group.name }} kicker={pick(FORUM.forum, lang)} title={pick(FORUM.newTitle, lang)} />
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-10">
        <div className="grid gap-5">
          <CrisisHelp lang={lang} />
          <WhoReads lang={lang} open={!!group.open_to_join} className="px-1" />
        </div>
        <div className="paper rounded-surface p-5 sm:p-9">
          <StartForm lang={lang} group={group.id} lessons={lessons} title={cleanLine(sp.title).slice(0, LIMITS.title)} item={item} />
        </div>
      </div>
    </div>
  );
}
