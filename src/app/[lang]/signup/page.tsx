import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/session';
import { SignUpForm } from '@/components/forms';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { AuthShell } from '@/components/auth-shell';
import { GoogleChoice, GoogleNotice } from '@/components/google-button';
import { googleEnabled, isGoogleError } from '@/lib/google';
import { gateFor, safeNext, unlockCopy } from '@/lib/access';
import { getLibraryArticle, getSession } from '@/lib/content';
import { getLesson } from '@/lib/study';
import type { Lang } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    title: t('signUp', lang), robots: { index: false },
  };
}

/** The title of the page `next` points at, so sign-up can name it. */
function titleFor(next: string, lang: Lang): { context?: string; title?: string; grouped?: boolean } {
  const gate = gateFor(next);
  if (!gate) return {};
  if (gate.kind === 'session') {
    const s = getSession(gate.n, lang);
    return s ? { context: `${pick({ en: 'Session', es: 'Sesión', pt: 'Sessão' }, lang)} ${s.n}: ${s.title}`, title: s.title } : {};
  }
  if (gate.kind === 'lesson') {
    const l = getLesson(gate.n, lang);
    // One of the six courses is read with a group: an account alone doesn't open it, so the headline can't say so.
    if (l && l.track !== 'basics') return { grouped: true };
    return l ? { context: `${pick({ en: 'Lesson', es: 'Lección', pt: 'Lição' }, lang)} ${l.pos}: ${l.title}`, title: l.title } : {};
  }
  if (gate.kind === 'library') {
    const a = getLibraryArticle(gate.section, gate.slug);
    return a ? { context: `${pick(a.title, lang)} · ${a.ref}`, title: pick(a.title, lang) } : {};
  }
  if (gate.kind === 'pathway') {
    const a = getLibraryArticle('encounter', gate.slug);
    return a ? { title: pick(a.title, lang) } : {};
  }
  return {};
}

export default async function SignUp({ searchParams }: { searchParams: Promise<{ next?: string; google?: string }> }) {
  const params = await searchParams;
  const asked = params.next ? safeNext(params.next, '') || null : null;
  const next = asked ?? '/';
  const notice = isGoogleError(params.google) ? params.google : null;
  if (await getCurrentUser()) redirect(next);
  const lang = await getLang();
  // Coming from a locked page, the headline names what the account opens and a link goes back.
  const { context, title, grouped } = asked ? titleFor(asked, lang) : {};
  const unlock = grouped ? null : unlockCopy(asked, lang, title);
  return (
    <AuthShell
      title={unlock ? `${unlock.heading}.` : pick({ en: 'Come on in.', es: 'Adelante.', pt: 'Pode entrar.' }, lang)}
      context={context}
      back={unlock?.back}
      intro={pick(
        {
          en: 'A free account opens both courses in full and the research library, and keeps your place and private notes as you go. It takes a minute.',
          es: 'Una cuenta gratis abre los dos cursos completos y la biblioteca de investigación, y guarda dónde vas y tus notas privadas. Toma un minuto.',
          pt: 'Uma conta grátis abre os dois cursos completos e a biblioteca de pesquisa, e guarda onde você está e suas notas privadas. Leva um minuto.',
        },
        lang,
      )}
      points={[
        withCounts(pick({ en: 'Both courses: {sessions} sessions and {lessons} lessons, with your place saved', es: 'Los dos cursos: {sessions} sesiones y {lessons} lecciones, con tu lugar guardado', pt: 'Os dois cursos: {sessions} sessões e {lessons} lições, com seu lugar salvo' }, lang), lang),
        pick({ en: 'The full research library, sources shown', es: 'La biblioteca de investigación completa, con sus fuentes', pt: 'A biblioteca de pesquisa completa, com as fontes' }, lang),
        pick({ en: 'Private notes, never shared with a group or anyone else', es: 'Notas privadas, que nunca se comparten con un grupo ni con nadie', pt: 'Notas privadas, nunca compartilhadas com um grupo nem com ninguém' }, lang),
        pick({ en: 'Join a group with a code from your facilitator', es: 'Únete a un grupo con el código de tu facilitador', pt: 'Entre em um grupo com o código do seu facilitador' }, lang),
        pick({ en: 'No mailing list. Delete everything any time.', es: 'Sin listas de correo. Borra todo cuando quieras.', pt: 'Sem lista de e-mails. Apague tudo quando quiser.' }, lang),
      ]}
    >
      {notice && <div className="mt-8 lg:mt-0"><GoogleNotice code={notice} lang={lang} /></div>}
      {googleEnabled() && <GoogleChoice next={next} lang={lang} signup />}
      <div className={notice || googleEnabled() ? '[&>form]:!mt-0' : undefined}>
        <SignUpForm next={next} lang={lang} />
      </div>
    </AuthShell>
  );
}
