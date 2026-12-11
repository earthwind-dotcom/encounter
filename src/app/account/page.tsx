import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { canFacilitate, signInMethods } from '@/lib/auth';
import { googleEnabled, isGoogleError } from '@/lib/google';
import { GoogleButton, GoogleNotice } from '@/components/google-button';
import { deleteAccount, leaveCohortAction, signOut, unlinkGoogleAction, updateName } from '@/app/actions';
import { cohortsForMember } from '@/lib/cohorts';
import { JoinCohortForm } from '@/components/cohort-forms';
import { StagePicker } from '@/components/stage-picker';
import { LangSwitch } from '@/components/lang-switch';
import { ThemeChoice } from '@/components/settings-menu';
import { getLang } from '@/lib/lang';
import { DELETE_WORD } from '@/lib/delete-confirm';
import { pick, t, type Lang } from '@/lib/i18n';
import { ArrowRight, Check, Compass, KeyRound, LayoutDashboard, Lock, LogOut, ShieldCheck, SlidersHorizontal, Trash2, UserRound, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui';

const COPY = {
  title: { en: 'Account settings', es: 'Ajustes de la cuenta', pt: 'Ajustes da conta' },
  dek: {
    en: 'Your name, how you sign in, and how the site looks. Your progress and notebook are on your home page.',
    es: 'Tu nombre, cómo entras y cómo se ve el sitio. Tu avance y tu cuaderno están en tu página de inicio.',
    pt: 'Seu nome, como você entra e como o site aparece. Seu progresso e seu caderno estão na sua página inicial.',
  },
  goHome: { en: 'Go to your home', es: 'Ir a tu inicio', pt: 'Ir para seu início' },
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
    en: 'Your facilitator will see which sessions you’ve marked done, so they know how you’re getting on. Never your notes, and never your answer to the private question.',
    es: 'Tu facilitador verá qué sesiones marcaste como hechas, para saber cómo vas. Nunca tus notas, y nunca tu respuesta a la pregunta privada.',
    pt: 'Seu facilitador verá quais sessões você marcou como feitas, para saber como você está indo. Nunca suas notas, e nunca sua resposta à pergunta privada.',
  },
  whereAreYou: { en: 'Where are you with following Jesus?', es: '¿Dónde estás en cuanto a seguir a Jesús?', pt: 'Onde você está em relação a seguir Jesus?' },
  onlyYou: {
    en: 'Optional, and private to you: no facilitator or group sees it. There’s no wrong answer, and you can change it any time. If you pick “Ready to start,” you might want to',
    es: 'Opcional, y privado: ningún facilitador ni grupo lo ve. No hay respuesta equivocada, y puedes cambiarla cuando quieras. Si eliges «Listo para empezar», quizá quieras',
    pt: 'Opcional, e privado: nenhum facilitador ou grupo vê. Não há resposta errada, e você pode mudar quando quiser. Se escolher “Pronto para começar”, talvez queira',
  },
  readPlain: { en: 'read what it means in plain words', es: 'leer qué significa en palabras sencillas', pt: 'ler o que significa em palavras simples' },
  or: { en: 'or', es: 'o', pt: 'ou' },
  talk: { en: 'talk to someone', es: 'hablar con alguien', pt: 'falar com alguém' },
  facilitating: { en: 'Facilitating', es: 'Facilitar', pt: 'Facilitar' },
  facilitatingHint: { en: 'Your groups, requests to talk, and the guides.', es: 'Tus grupos, las solicitudes para hablar y las guías.', pt: 'Seus grupos, os pedidos de conversa e os guias.' },
  session: { en: 'This device', es: 'Este dispositivo', pt: 'Este dispositivo' },
  sessionHint: { en: 'Sign out here when you’re on a shared computer.', es: 'Sal aquí si usas una computadora compartida.', pt: 'Saia aqui se estiver num computador compartilhado.' },
  danger: { en: 'Delete your account', es: 'Borrar tu cuenta', pt: 'Excluir sua conta' },
  dangerHint: { en: 'Everything goes, for good.', es: 'Todo se borra, para siempre.', pt: 'Tudo é apagado, para sempre.' },
  deleteMine: { en: 'Delete my account', es: 'Borrar mi cuenta', pt: 'Excluir minha conta' },
  deleteWarn: {
    en: 'This permanently deletes your account, progress, notes, notebook and answers. It can’t be undone.',
    es: 'Esto borra para siempre tu cuenta, tu avance, tus notas, tu cuaderno y tus respuestas. No se puede deshacer.',
    pt: 'Isto exclui para sempre sua conta, seu progresso, suas notas, seu caderno e suas respostas. Não pode ser desfeito.',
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

export default async function Account({ searchParams }: { searchParams: Promise<{ google?: string; saved?: string; delete?: string }> }) {
  const user = await requireUser('/account');
  const params = await searchParams;
  const notice = params.google === 'connected' || isGoogleError(params.google) ? params.google : null;
  const lang = await getLang();
  const c = (k: keyof typeof COPY) => pick(COPY[k], lang);
  const db = await getDb();
  const [stageRows, groups, methods, session1] = await Promise.all([
    db.query<{ stage: string }>('SELECT stage FROM journey_stage WHERE user_id = $1', [user.id]),
    cohortsForMember(db, user.id),
    signInMethods(db, user.id),
    db.query('SELECT 1 FROM progress WHERE user_id = $1 AND item_key = $2', [user.id, 'course:1']),
  ]);
  // The private question is offered after Session 1, never to someone who just arrived.
  const showStage = stageRows.length > 0 || session1.length > 0;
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
      <p className="sans mt-4"><Link href="/" className="inline-flex items-center gap-1.5 text-small font-medium">{c('goHome')} <ArrowRight size={14} aria-hidden="true" /></Link></p>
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
              <Link href="/forgot" className="btn btn-ghost btn-sm">{methods.hasPassword ? c('changePassword') : c('setPassword')}</Link>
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
                  googleEnabled() && <span className="w-full sm:w-auto"><GoogleButton lang={lang} connect /></span>
                )}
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
          {groups.length > 0 && (
            <ul className="m-0 mb-2 list-none space-y-2 p-0">
              {groups.map((g) => (
                <li key={g.id} className="well flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="font-medium">{g.name}</span>
                    {g.facilitator_name && <span className="sans block text-small text-[var(--ink-soft)]">{c('with')} {g.facilitator_name}</span>}
                  </span>
                  <form action={leaveCohortAction.bind(null, g.id)}>
                    <button className="btn btn-ghost btn-sm">{c('leave')}</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <JoinCohortForm lang={lang} />
          <p className="sans mt-4 flex gap-2 text-micro leading-relaxed text-[var(--faint)]"><ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {c('facSees')}</p>
        </Row>

        {showStage && (
          <Row id="stage" icon={<Compass size={18} />} title={c('whereAreYou')}>
            <p className="sans text-small leading-relaxed text-[var(--ink-soft)]">
              <Lock size={12} className="mr-1 inline -translate-y-px" aria-hidden="true" /> {c('onlyYou')} <Link href="/course/pathway/offer">{c('readPlain')}</Link> {c('or')} <Link href="/talk">{c('talk')}</Link>.
            </p>
            <StagePicker initial={stageRows[0]?.stage ?? null} lang={lang} />
          </Row>
        )}

        {canFacilitate(user) && (
          <Row id="facilitating" icon={<LayoutDashboard size={18} />} title={c('facilitating')} hint={c('facilitatingHint')}>
            <Link href="/facilitate" className="btn btn-ghost"><LayoutDashboard size={15} aria-hidden="true" /> {t('desk', lang)}</Link>
          </Row>
        )}

        <Row id="device" icon={<LogOut size={18} />} title={c('session')} hint={c('sessionHint')}>
          <form action={signOut} data-clears-drafts><button className="btn btn-ghost"><LogOut size={15} aria-hidden="true" /> {t('signOut', lang)}</button></form>
        </Row>

        <Row id="delete" icon={<Trash2 size={18} />} title={c('danger')} hint={c('dangerHint')}>
          <details className="sans text-small" open={params.delete === 'confirm' || undefined}>
            <summary className="inline-flex cursor-pointer list-none rounded-full border border-[var(--rule-strong)] px-4 py-2 font-medium text-[var(--danger)] hover:bg-[var(--glass-inner-hover)] [&::-webkit-details-marker]:hidden">{c('deleteMine')}</summary>
            <form action={deleteAccount} data-clears-drafts className="well mt-3 max-w-md p-5">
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
