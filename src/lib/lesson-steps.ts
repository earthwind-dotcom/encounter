import 'server-only';
import { renderMarkdown, type Session } from './content';
import type { Lesson } from './study';
import { promoteLeadLabels, withToc, type TocItem } from './toc';
import { pick, type Lang } from './i18n';
import { STUDY_COPY } from '@/app/[lang]/study/copy';

/**
 * A session's or lesson's steps (its <h2> sections), with the same ids the lesson page gives them,
 * so the member home can link to /course/n#step. Mirrors src/app/[lang]/course/[n]/page.tsx and
 * src/app/[lang]/study/[n]/page.tsx: keep the three in step.
 */
export function sessionSteps(s: Session, lang: Lang): TocItem[] {
  const textLang = s.translated ? lang : 'en';
  // The session page shows the opening question in its own card and drops it from the guide.
  const body = promoteLeadLabels(renderMarkdown(s.participant, textLang)).replace(/^\s*<h2>([^<]*)<\/h2>\s*<p>[\s\S]*?<\/p>/, (whole, h: string) =>
    /^(the question|la pregunta|a pergunta)$/i.test(h.trim()) ? '' : whole,
  );
  return withToc(body).toc;
}

export function lessonSteps(l: Lesson, lang: Lang): TocItem[] {
  const textLang = l.translated ? lang : 'en';
  const { toc } = withToc(renderMarkdown(l.body, textLang).replace(/<pre>/g, '<pre tabindex="0">'));
  if (l.notebook.length) toc.push({ id: 'notebook', text: pick(STUDY_COPY.yourNotebook, lang) });
  return toc;
}
