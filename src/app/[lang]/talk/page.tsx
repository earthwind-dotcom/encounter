import Link from 'next/link';
import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { OFFER_HREF } from '@/lib/routes';
import { pick, t } from '@/lib/i18n';
import { TalkForm } from '@/components/forms';
import { CrisisHelp } from '@/components/crisis-help';
import Image from 'next/image';
import { Hand, MailX } from 'lucide-react';
import { AUTHOR } from '@/components/author-note';
import { IconTile, PageHeader } from '@/components/ui';
import { seo } from '@/lib/seo';
import { lhref } from '@/lib/lang-url';
import { LeaveQuickly, LeaveQuicklyNote } from '@/components/leave-quickly';
import { SAFE_LINK, SAFEGUARDING_PATH } from '@/lib/safeguarding';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick({ en: 'Talk to someone', es: 'Habla con alguien', pt: 'Fale com alguém' }, lang);
  const description = pick({ en: 'Ask a question, talk something through, or say you want to follow Jesus. A real person reads every message.', es: 'Haz una pregunta, platica algo a fondo o di que quieres seguir a Jesús. Una persona real lee cada mensaje.', pt: 'Faça uma pergunta, converse sobre algo ou diga que quer seguir Jesus. Uma pessoa real lê cada mensagem.' }, lang);
  return { title, description, ...seo('/talk', lang, { title, description }) };
}

export default async function Talk() {
  const [user, lang] = await Promise.all([getCurrentUser(), getLang()]);
  const points: [React.ReactNode, string][] = [
    [
      <span key="u" className="relative block h-full w-full overflow-hidden rounded-control"><Image src={AUTHOR.photo} alt="" fill sizes="36px" className="object-cover" style={{ objectPosition: '50% 28%' }} /></span>,
      pick({ en: 'Only Irwin reads your message, never group leaders. He answers it himself, usually within about 24 hours.', es: 'Solo Irwin lee tu mensaje, nunca los líderes de grupo. Él mismo responde, normalmente en unas 24 horas.', pt: 'Só o Irwin lê sua mensagem, nunca os líderes de grupo. Ele mesmo responde, normalmente em cerca de 24 horas.' }, lang),
    ],
    [<MailX key="m" size={17} />, pick({ en: 'No mailing list, and we never pass on your details.', es: 'Sin listas de correo, y nunca compartimos tus datos.', pt: 'Sem lista de e-mails, e nunca repassamos seus dados.' }, lang)],
    [<Hand key="h" size={17} />, pick({ en: 'You can stop the conversation at any point.', es: 'Puedes terminar la conversación cuando quieras.', pt: 'Você pode encerrar a conversa quando quiser.' }, lang)],
  ];
  return (
    <div className="shell grid items-start gap-10 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-16">
      <PageHeader
        kicker={t('navTalk', lang)}
        title={pick({ en: 'A real person, not a funnel.', es: 'Una persona real, no un embudo de ventas.', pt: 'Uma pessoa real, não um funil.' }, lang)}
        dek={pick(
          {
            en: 'Ask the question you haven’t been able to ask anyone. Talk through something hard. Tell us you think you want to follow Jesus and don’t know what that means yet. Or just say hello.',
            es: 'Haz la pregunta que no has podido hacerle a nadie. Platica algo difícil. Cuéntanos que crees que quieres seguir a Jesús y todavía no sabes qué significa. O simplemente saluda.',
            pt: 'Faça a pergunta que você não conseguiu fazer a ninguém. Converse sobre algo difícil. Conte que acha que quer seguir Jesus e ainda não sabe o que isso significa. Ou só diga olá.',
          },
          lang,
        )}
      >
        <ul className="sans mt-8 list-none space-y-3 p-0">
          {points.map(([icon, text]) => (
            <li key={text} className="flex items-center gap-3 border-b border-[var(--rule)] pb-3 text-ui text-[var(--ink-soft)] last:border-b-0">
              <IconTile className="!h-9 !w-9 overflow-hidden">{icon}</IconTile> {text}
            </li>
          ))}
        </ul>
        <p className="sans mt-8 max-w-[46ch] text-ui leading-relaxed text-[var(--ink-soft)]">
          {pick({ en: 'Not ready to write yet? That’s fine.', es: '¿Todavía no quieres escribir? Está bien.', pt: 'Ainda não quer escrever? Tudo bem.' }, lang)}{' '}
          <Link href={lhref(lang, OFFER_HREF)}>{pick({ en: 'Read what following Jesus means, in plain words', es: 'Lee qué significa seguir a Jesús, en palabras sencillas', pt: 'Leia o que significa seguir Jesus, em palavras simples' }, lang)}</Link>.
        </p>
        <p className="sans mt-3 max-w-[46ch] text-ui leading-relaxed text-[var(--ink-soft)]">
          {pick({ en: 'Who reads your message, and what we do if you tell us about harm:', es: 'Quién lee tu mensaje, y qué hacemos si nos cuentas de un daño:', pt: 'Quem lê sua mensagem, e o que fazemos se você nos contar sobre um dano:' }, lang)}{' '}
          <Link href={lhref(lang, SAFEGUARDING_PATH)}>{pick(SAFE_LINK, lang)}</Link>.
        </p>
        <LeaveQuicklyNote lang={lang} className="mt-8 max-w-[52ch]" />
        <LeaveQuickly lang={lang} />
      </PageHeader>
      <div className="paper rise rise-1 rounded-surface p-6 sm:p-9 lg:mt-16">
        <CrisisHelp lang={lang} />
        <div className="mt-6" />
        <TalkForm defaultName={user?.name} defaultContact={user?.email} lang={lang} />
      </div>
    </div>
  );
}
