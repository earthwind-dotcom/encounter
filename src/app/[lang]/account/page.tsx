import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { seesDesk, signInMethods } from '@/lib/auth';
import { isRecent } from '@/lib/ask-again';
import { stepHref, STEP_SETUP_PATH } from '@/lib/second-step';
import { STEP } from '@/lib/step-copy';
import { googleEnabled, isGoogleError } from '@/lib/google';
import { GOOGLE_CONNECT, GoogleButton, GoogleNotice } from '@/components/google-button';
import { deleteAccount, signOut, unlinkGoogleAction, updateName } from '@/app/actions';
import { cohortsForMember } from '@/lib/cohorts';
import { countMyPosts } from '@/lib/forum';
import { FORUM } from '@/lib/forum-copy';
import { JoinCohortForm } from '@/components/cohort-forms';
import { LangSwitch } from '@/components/lang-switch';
import { ThemeChoice } from '@/components/settings-menu';
import { getLang } from '@/lib/lang';
import { DELETE_WORD } from '@/lib/delete-confirm';
import { pick, t, type Lang } from '@/lib/i18n';
import { ArrowRight, Check, Download, KeyRound, LayoutDashboard, LogOut, ShieldCheck, SlidersHorizontal, Trash2, UserRound, Users, MessagesSquare } from 'lucide-react';
import { CLAUDE } from '@/lib/claude-copy';
import { PageHeader } from '@/components/ui';
import { lhref } from '@/lib/lang-url';

const COPY = {
  title: { en: 'Account settings', es: 'Ajustes de la cuenta', pt: 'Ajustes da conta' },
  dek: {
    en: 'Your name, how you sign in, and how the site looks. Your progress, notes and the private question are on your You page.',
    es: 'Tu nombre, cómo entras y cómo se ve el sitio. Tu avance, tus notas y la pregunta privada están en tu página Tú.',
    pt: 'Seu nome, como você entra e como o site aparece. Seu progresso, suas notas e a pergunta particular estão na sua página Você.',
  },
  goHome: { en: 'Go to your You page', es: 'Ir a tu página Tú', pt: 'Ir para sua página Você' },
  data: { en: 'Your notes', es: 'Tus notas', pt: 'Suas notas' },
  dataHint: { en: 'Yours to keep, in a file you can open anywhere.', es: 'Tuyas para guardar, en un archivo que puedes abrir donde sea.', pt: 'Suas para guardar, num arquivo que você abre em qualquer lugar.' },
  download: { en: 'Download my notes (Markdown)', es: 'Descargar mis notas (Markdown)', pt: 'Baixar minhas notas (Markdown)' },
  downloadNote: {
    en: 'Every note and notebook answer you’ve written, in one .md file. It’s made when you click and sent only to you.',
    es: 'Cada nota y respuesta del cuaderno que escribiste, en un archivo .md. Se crea al hacer clic y solo te llega a ti.',
    pt: 'Cada nota e resposta do caderno que você escreveu, num arquivo .md. É criado quando você clica e só chega a você.',
  },
  profile: { en: 'Profile', es: 'Perfil', pt: 'Perfil' },
  profileHint: { en: 'What we call you around the site.', es: 'Cómo te llamamos en el sitio.', pt: 'Como chamamos você no site.' },
  name: { en: 'Name', es: 'Nombre', pt: 'Nome' },
  email: { en: 'Email', es: 'Correo', pt: 'E-mail' },
  save: { en: 'Save', es: 'Guardar', pt: 'Salvar' },
  savedName: { en: 'Name saved.', es: 'Nombre guardado.', pt: 'Nome salvo.' },
  howSignIn: { en: 'How you sign in', es: 'Cómo entras', pt: 'Como você entra' },
  signInHint: { en: 'Your password, and Google if you use it.', es: 'Tu contraseña, y Google si lo usas.', pt: 'Sua senha, e o Google se você usar.' },
  password: { en: 'Password', es: 'Contraseña', pt: 'Senha' },
  hasPassword: { en: 'Set', es: 'Creada', pt: 'Criada' },
  noPassword: { en: 'No password yet', es: 'Aún sin contraseña', pt: 'Ainda sem senha' },
  changePassword: { en: 'Change it by email', es: 'Cámbiala por correo', pt: 'Mude por e-mail' },
  setPassword: { en: 'Set one by email', es: 'Crea una por correo', pt: 'Crie uma por e-mail' },
  googleOn: { en: 'Connected', es: 'Conectado', pt: 'Conectado' },
  googleOff: { en: 'Use your Google account to sign in with one tap.', es: 'Usa tu cuenta de Google para entrar con un toque.', pt: 'Use sua conta do Google para entrar com um toque.' },
  disconnect: { en: 'Disconnect', es: 'Desconectar', pt: 'Desconectar' },
  keepOne: { en: 'Set a password before disconnecting, so you can still get in.', es: 'Crea una contraseña antes de desconectar, para que puedas seguir entrando.', pt: 'Crie uma senha antes de desconectar, para continuar conseguindo entrar.' },
  look: { en: 'Language and theme', es: 'Idioma y tema', pt: 'Idioma e tema' },
  lookHint: { en: 'The language is saved to your account. The theme is kept on this device.', es: 'El idioma se guarda en tu cuenta. El tema se guarda en este dispositivo.', pt: 'O idioma fica salvo na sua conta. O tema fica neste dispositivo.' },
  group: { en: 'Your group', es: 'Tu grupo', pt: 'Seu grupo' },
  groupHint: {
    en: 'Doing the course with a group? Enter the code your facilitator gave you.',
    es: '¿Haces el curso con un grupo? Escribe el código que te dio tu facilitador.',
    pt: 'Está fazendo o curso com um grupo? Digite o código que seu facilitador deu.',
  },
  with: { en: 'with', es: 'con', pt: 'com' },
  leave: { en: 'Leave', es: 'Salir', pt: 'Sair' },
  facSees: {
    en: 'Your group’s leaders will see which sessions or lessons you’ve marked done and whether you came to each meeting, so they know how you’re getting on. Only they see that. Never your notes, and never your answer to the private question. What you post in the group’s forum, everyone in the group can read.',
    es: 'Quienes dirigen tu grupo verán qué sesiones o lecciones marcaste como hechas y si viniste a cada reunión, para saber cómo vas. Solo ellos lo ven. Nunca tus notas, y nunca tu respuesta a la pregunta privada. Lo que publiques en el foro del grupo lo puede leer todo el grupo.',
    pt: 'Quem conduz seu grupo verá quais sessões ou lições você marcou como feitas e se você veio a cada encontro, para saber como você está indo. Só eles veem isso. Nunca suas notas, e nunca sua resposta à pergunta privada. O que você publicar no fórum do grupo, todos no grupo podem ler.',
  },
  facilitating: { en: 'Facilitating', es: 'Facilitar', pt: 'Facilitar' },
  facilitatingHint: { en: 'Your groups, requests to talk, and the guides.', es: 'Tus grupos, las solicitudes para hablar y las guías.', pt: 'Seus grupos, os pedidos de conversa e os guias.' },
  session: { en: 'This device', es: 'Este dispositivo', pt: 'Este dispositivo' },
  sessionHint: { en: 'Sign out here when you’re on a shared computer.', es: 'Sal aquí si usas una computadora compartida.', pt: 'Saia aqui se estiver num computador compartilhado.' },
  danger: { en: 'Delete your account', es: 'Borrar tu cuenta', pt: 'Excluir sua conta' },
  dangerHint: { en: 'Everything goes, for good.', es: 'Todo se borra, para siempre.', pt: 'Tudo é apagado, para sempre.' },
  deleteMine: { en: 'Delete my account', es: 'Borrar mi cuenta', pt: 'Excluir minha conta' },
  deleteWarn: {
    en: 'This permanently deletes your account, progress, notes, notebook, answers and group forum posts. It can’t be undone.',
    es: 'Esto borra para siempre tu cuenta, tu avance, tus notas, tu cuaderno, tus respuestas y lo que publicaste en foros de grupo. No se puede deshacer.',
    pt: 'Isto exclui para sempre sua conta, seu progresso, suas notas, seu caderno, suas respostas e o que você publicou em fóruns de grupo. Não pode ser desfeito.',
  },
  deleteAll: { en: 'Delete everything', es: 'Borrar todo', pt: 'Excluir tudo' },
  typeToConfirm: { en: 'To confirm, type {word}', es: 'Para confirmar, escribe {word}', pt: 'Para confirmar, digite {word}' },
  typeMismatch: {
    en: 'Nothing was deleted. Type {word} in the box to confirm.',
    es: 'No se borró nada. Escribe {word} en la casilla para confirmar.',
    pt: 'Nada foi excluído. Digite {word} no campo para confirmar.',
  },
} satisfies Record<string, Record<Lang, string>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(COPY.title, await getLang()), robots: { index: false } };
}

/** One settings row: what it is on the left (the margin), the controls on the right. */
function Row({ id, icon, title, hint, children }: { id: string; icon: React.ReactNode; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-28 gap-4 border-t border-[var(--rule)] py-8 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10" aria-labelledby={`${id}-h`}>
      <div>
        <h2 id={`${id}-h`} className="flex items-center gap-2.5 text-body font-medium leading-snug"><span className="text-[var(--accent)]" aria-hidden="true">{icon}</span> {title}</h2>
        {hint && <p className="sans mt-1.5 text-small leading-relaxed text-[var(--ink-soft)]">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default async function Account({ searchParams }: { searchParams: Promise<{ google?: string; saved?: string; delete?: string; left?: string }> }) {
  const user = await requireUser('/account');
  const params = await searchParams;
  const notice = params.google === 'connected' || isGoogleError(params.google) ? params.google : null;
  const lang = await getLang();
  const c = (k: keyof typeof COPY) => pick(COPY[k], lang);
  const db = await getDb();
  const [groups, methods, forumPosts, recent] = await Promise.all([cohortsForMember(db, user.id), signInMethods(db, user.id), countMyPosts(db, user.id), isRecent()]);
  const themeLabels = {
    settings: t('settings', lang),
    theme: t('theme', lang),
    language: t('language', lang),
    light: t('themeLight', lang),
    dark: t('themeDark', lang),
    system: t('themeSystem', lang),
  };

  return (
    <div className="shell max-w-5xl pb-10">
      <PageHeader kicker={t('account', lang)} title={c('title')} dek={c('dek')} />
      <p className="sans mt-4"><Link href={lhref(lang, '/you')} className="hit inline-flex items-center gap-1.5 text-small font-medium">{c('goHome')} <ArrowRight size={14} aria-hidden="true" /></Link></p>
      {notice && <div className="mt-6 max-w-2xl"><GoogleNotice code={notice} lang={lang} /></div>}

      <div className="paper rise rise-1 mt-10 !rounded-surface px-6 sm:px-10 [&>section:first-child]:border-t-0">
        <Row id="profile" icon={<UserRound size={18} />} title={c('profile')} hint={c('profileHint')}>
          <form action={updateName} className="flex flex-wrap items-end gap-3">
            <label className="field !mb-0 min-w-0 flex-1 basis-60">
              <span>{c('name')}</span>
              <input className="input" name="name" defaultValue={user.name} required maxLength={80} autoComplete="name" />
            </label>
            <button className="btn btn-ghost" type="submit">{c('save')}</button>
          </form>
          {params.saved === 'name' && <p className="sans mt-3 inline-flex items-center gap-1.5 text-small text-[var(--ok)]" role="status"><Check size={15} aria-hidden="true" /> {c('savedName')}</p>}
          <p className="sans mt-5 text-micro font-medium text-[var(--ink-soft)]">{c('email')}</p>
          <p className="mt-1 break-all text-ui">{user.email}</p>
        </Row>

        <Row id="signin-methods" icon={<KeyRound size={18} />} title={c('howSignIn')} hint={c('signInHint')}>
          <ul className="sans m-0 grid list-none gap-3 p-0">
            <li className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-[var(--rule)] px-4 py-3.5">
              <span className="min-w-0">
                <span className="block text-ui font-medium">{c('password')}</span>
                <span className="block text-small text-[var(--ink-soft)]">{methods.hasPassword ? c('hasPassword') : c('noPassword')}</span>
              </span>
              <Link href={lhref(lang, '/forgot')} className="btn btn-ghost btn-sm">{methods.hasPassword ? c('changePassword') : c('setPassword')}</Link>
            </li>
            {(googleEnabled() || methods.googleEmail) && (
              <li className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-[var(--rule)] px-4 py-3.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-ui font-medium">Google</span>
                  <span className={`block text-small text-[var(--ink-soft)] ${methods.googleEmail ? 'truncate' : 'text-pretty'}`}>
                    {methods.googleEmail ? <><span className="text-[var(--ok)]">{c('googleOn')}</span> · {methods.googleEmail}</> : c('googleOff')}
                  </span>
                </span>
                {methods.googleEmail ? (
                  methods.hasPassword ? (
                    <form action={unlinkGoogleAction}><button className="btn btn-ghost btn-sm">{c('disconnect')}</button></form>
                  ) : (
                    <span className="w-full text-micro text-[var(--faint)]">{c('keepOne')}</span>
                  )
                ) : (
                  googleEnabled() && (
                    <span className="w-full sm:w-auto">
                      {/* Signed in a while ago: they say who they are first, then connect. */}
                      {recent ? <GoogleButton lang={lang} connect /> : <Link href={lhref(lang, stepHref('enter', '/account'))} className="btn btn-ghost w-full">{GOOGLE_CONNECT[lang]}</Link>}
                    </span>
                  )
                )}
              </li>
            )}
            {(user.role === 'admin' || user.step) && (
              <li className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-[var(--rule)] px-4 py-3.5">
                <span className="min-w-0 flex-1 basis-52">
                  <span className="block text-ui font-medium">{pick(STEP.name, lang)}</span>
                  <span className="block text-small text-[var(--ink-soft)]">{pick(STEP.hint, lang)}</span>
                </span>
                <Link href={lhref(lang, STEP_SETUP_PATH)} className="btn btn-ghost btn-sm" data-second-step-link>{pick(STEP.open, lang)}</Link>
              </li>
            )}
          </ul>
        </Row>

        <Row id="look" icon={<SlidersHorizontal size={18} />} title={c('look')} hint={c('lookHint')}>
          <div className="flex flex-wrap gap-x-10 gap-y-6">
            <div>
              <p className="kicker mb-2">{t('language', lang)}</p>
              <LangSwitch lang={lang} />
            </div>
            <div>
              <p className="kicker mb-2">{t('theme', lang)}</p>
              <ThemeChoice labels={themeLabels} />
            </div>
          </div>
        </Row>

        <Row id="group" icon={<Users size={18} />} title={c('group')} hint={groups.length ? undefined : c('groupHint')}>
          {params.left && <p className="sans mb-3 inline-flex items-center gap-1.5 text-small text-[var(--ok)]" role="status"><Check size={15} aria-hidden="true" /> {pick(FORUM.left, lang)}</p>}
          {groups.length > 0 && (
            <ul className="m-0 mb-2 list-none space-y-2 p-0">
              {groups.map((g) => (
                <li key={g.id} className="well flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="font-medium">{g.name}</span>
                    {g.facilitator_name && <span className="sans block text-small text-[var(--ink-soft)]">{c('with')} {g.facilitator_name}</span>}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <Link href={lhref(lang, `/groups/${g.id}`)} className="btn btn-ghost btn-sm min-h-11">{pick(FORUM.forum, lang)}<span className="sr-only">, {g.name}</span></Link>
                    <Link href={lhref(lang, `/groups/${g.id}/leave`)} className="btn btn-ghost btn-sm min-h-11" data-leave-group>{c('leave')}<span className="sr-only"> {g.name}</span></Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {forumPosts > 0 && <p className="sans m-0"><Link href={lhref(lang, '/groups/posts')} className="inline-flex min-h-11 items-center gap-1.5 text-small font-medium" data-my-forum-posts>{pick(FORUM.mine, lang)} ({forumPosts}) <ArrowRight size={14} aria-hidden="true" /></Link></p>}
          <JoinCohortForm lang={lang} />
          <p className="sans mt-4 flex gap-2 text-micro leading-relaxed text-[var(--faint)]"><ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {c('facSees')}</p>
        </Row>


        {seesDesk(user) && (
          <Row id="facilitating" icon={<LayoutDashboard size={18} />} title={c('facilitating')} hint={c('facilitatingHint')}>
            <Link href={lhref(lang, '/facilitate')} className="btn btn-ghost"><LayoutDashboard size={15} aria-hidden="true" /> {t('desk', lang)}</Link>
          </Row>
        )}

        {user.role === 'admin' && (
          <Row id="claude" icon={<MessagesSquare size={18} />} title={pick(CLAUDE.title, lang)} hint={pick(CLAUDE.accountHint, lang)}>
            <Link href={lhref(lang, '/facilitate/claude')} className="btn btn-ghost"><MessagesSquare size={15} aria-hidden="true" /> {pick(CLAUDE.open, lang)}</Link>
          </Row>
        )}

        <Row id="device" icon={<LogOut size={18} />} title={c('session')} hint={c('sessionHint')}>
          <form action={signOut} data-clears-drafts><button className="btn btn-ghost"><LogOut size={15} aria-hidden="true" /> {t('signOut', lang)}</button></form>
        </Row>

        <Row id="data" icon={<Download size={18} />} title={c('data')} hint={c('dataHint')}>
          <a href={lhref(lang, '/api/notebook/export')} download className="btn btn-ghost max-w-full !whitespace-normal text-left" data-export-notes=""><Download size={15} aria-hidden="true" /> {c('download')}</a>
          <p className="sans mt-3 max-w-[52ch] text-micro leading-relaxed text-[var(--faint)]">{c('downloadNote')}</p>
        </Row>

        <Row id="delete" icon={<Trash2 size={18} />} title={c('danger')} hint={c('dangerHint')}>
          <details className="sans text-small" open={params.delete === 'confirm' || params.delete === 'open' || undefined}>
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-full border border-[var(--rule-strong)] px-4 py-2 font-medium text-[var(--danger)] hover:bg-[var(--glass-inner-hover)] [&::-webkit-details-marker]:hidden">{c('deleteMine')}</summary>
            <form action={deleteAccount} data-clears-drafts="once-deleted" className="well mt-3 max-w-md p-5">
              <p className="mb-4 text-[var(--ink-soft)]">{c('deleteWarn')}</p>
              <label className="field">
                <span>{c('typeToConfirm').replace('{word}', DELETE_WORD[lang])}</span>
                <input
                  className="input"
                  name="confirm"
                  required
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-describedby={params.delete === 'confirm' ? 'delete-mismatch' : undefined}
                  aria-invalid={params.delete === 'confirm' || undefined}
                />
              </label>
              {params.delete === 'confirm' && (
                <p id="delete-mismatch" className="mb-4 text-[var(--danger)]" role="alert">{c('typeMismatch').replace('{word}', DELETE_WORD[lang])}</p>
              )}
              <button className="btn !bg-none !bg-[var(--danger)] !text-white"><Trash2 size={15} aria-hidden="true" /> {c('deleteAll')}</button>
            </form>
          </details>
        </Row>
      </div>
    </div>
  );
}
