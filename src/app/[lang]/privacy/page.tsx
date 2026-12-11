import type { Metadata } from 'next';
import Link from 'next/link';
import { GROUP_PRIVACY } from '@/lib/join';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { seo } from '@/lib/seo';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

type L = Record<Lang, string>;
const TITLE: L = { en: 'Privacy', es: 'Privacidad', pt: 'Privacidade' };

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(TITLE, lang);
  return { title, ...seo('/privacy', lang, { title }) };
}

/** The notice, one block per language. Portuguese follows the Spanish structure. */
const COPY = {
  heading: { en: 'What we keep, and why', es: 'Qué guardamos, y por qué', pt: 'O que guardamos, e por quê' },
  intro: {
    en: 'Faith is personal, and some of what people bring here is the most private thing they have. We keep as little as we can, we never sell or share it, and you can delete it.',
    es: 'La fe es algo personal, y parte de lo que la gente trae aquí es lo más privado que tiene. Guardamos lo menos posible, nunca lo vendemos ni lo compartimos, y puedes borrarlo.',
    pt: 'A fé é pessoal, e parte do que as pessoas trazem aqui é o que elas têm de mais íntimo. Guardamos o mínimo possível, nunca vendemos nem compartilhamos, e você pode apagar.',
  },
  reading: { en: 'Reading', es: 'Leer', pt: 'Ler' },
  readingP: {
    en: 'The home and About pages, the course overview and the short answers can be read without an account; the course itself, the full answers and the library need a free one. We don’t run advertising trackers.',
    es: 'El inicio, las páginas Acerca de, el resumen del curso y las respuestas cortas se pueden leer sin cuenta; el curso en sí, las respuestas completas y la biblioteca necesitan una cuenta gratis. No usamos rastreadores de publicidad.',
    pt: 'O início, as páginas Sobre, o resumo do curso e as respostas curtas podem ser lidos sem conta; o curso em si, as respostas completas e a biblioteca precisam de uma conta grátis. Não usamos rastreadores de publicidade.',
  },
  countingP: {
    en: 'We count visits, not visitors. Each day we add up how often a page was opened or read to the end, and how often a session, lesson or practice was marked done, by language. Those tallies carry no name, account, address or device, so they can’t lead back to you, and we never count anyone’s answer about following Jesus or what a message is about. If your browser sends Do Not Track or Global Privacy Control, nothing is counted.',
    es: 'Contamos visitas, no visitantes. Cada día sumamos cuántas veces se abrió una página o se leyó hasta el final, y cuántas veces se marcó como hecha una sesión, una lección o una práctica, por idioma. Esos conteos no llevan nombre, cuenta, dirección ni dispositivo, así que no pueden llevar a ti, y nunca contamos la respuesta de nadie sobre seguir a Jesús ni de qué trata un mensaje. Si tu navegador envía Do Not Track o Global Privacy Control, no se cuenta nada.',
    pt: 'Contamos visitas, não visitantes. A cada dia somamos quantas vezes uma página foi aberta ou lida até o fim, e quantas vezes uma sessão, lição ou prática foi marcada como feita, por idioma. Essas contagens não levam nome, conta, endereço nem aparelho, então não podem levar até você, e nunca contamos a resposta de ninguém sobre seguir Jesus nem o assunto de uma mensagem. Se o seu navegador envia Do Not Track ou Global Privacy Control, nada é contado.',
  },
  account: { en: 'If you create an account', es: 'Si creas una cuenta', pt: 'Se você criar uma conta' },
  a1b: { en: 'Your name, email and a scrambled form of your password.', es: 'Tu nombre, tu correo y una forma cifrada de tu contraseña.', pt: 'Seu nome, seu e-mail e uma forma cifrada da sua senha.' },
  a1: { en: 'We can’t see your password.', es: 'No podemos ver tu contraseña.', pt: 'Não conseguimos ver sua senha.' },
  a2b: { en: 'What you’ve marked as done', es: 'Lo que has marcado como hecho', pt: 'O que você marcou como feito' },
  a2: { en: ', so we can show you where you are.', es: ', para mostrarte dónde vas.', pt: ', para mostrar onde você está.' },
  a3b: { en: 'Your notes.', es: 'Tus notas.', pt: 'Suas notas.' },
  a3: { en: 'Private to you. Facilitators and admins can’t read them in the app.', es: 'Son solo tuyas. Ni los facilitadores ni los administradores pueden leerlas en la aplicación.', pt: 'São só suas. Facilitadores e administradores não podem lê-las no aplicativo.' },
  a4b: { en: 'Where you are with following Jesus', es: 'Dónde estás en cuanto a seguir a Jesús', pt: 'Onde você está em relação a seguir Jesus' },
  a4: { en: ', only if you choose to say. It’s for you, not a scoreboard.', es: ', solo si decides decirlo. Es para ti, no es un marcador.', pt: ', só se você quiser dizer. É para você, não um placar.' },
  a5b: { en: 'If you sign in with Google:', es: 'Si entras con Google:', pt: 'Se você entrar com o Google:' },
  a5: {
    en: 'Google tells us your name, your email and an ID number for your Google account, so we know it’s you next time. We ask for nothing else. We never see your Google password, contacts, files or anything in your Google account, and Google isn’t told what you read here. You can disconnect it from your page.',
    es: 'Google nos da tu nombre, tu correo y un número que identifica tu cuenta de Google, para reconocerte la próxima vez. No pedimos nada más. Nunca vemos tu contraseña de Google, tus contactos, tus archivos ni nada de tu cuenta de Google, y Google no se entera de lo que lees aquí. Puedes desconectarlo desde tu página.',
    pt: 'O Google nos informa seu nome, seu e-mail e um número que identifica sua conta do Google, para reconhecermos você da próxima vez. Não pedimos mais nada. Nunca vemos sua senha do Google, seus contatos, seus arquivos nem nada da sua conta do Google, e o Google não fica sabendo o que você lê aqui. Você pode desconectá-lo pela sua página.',
  },
  group: { en: 'If you join a group', es: 'Si te unes a un grupo', pt: 'Se você entrar em um grupo' },
  groupP: GROUP_PRIVACY,
  groupStudyP: {
    en: 'In a group working through Reading the Bible Well, it’s which lessons you’ve marked done instead, and never your notebook.',
    es: 'En un grupo que hace Leer bien la Biblia, en lugar de sesiones son las lecciones que marcaste como hechas, y nunca tu cuaderno.',
    pt: 'Num grupo que faz Ler bem a Bíblia, em vez de sessões são as lições que você marcou como feitas, e nunca o seu caderno.',
  },
  message: { en: 'If you send a message', es: 'Si envías un mensaje', pt: 'Se você enviar uma mensagem' },
  messageP: {
    en: 'We keep your name, how to reach you, and what you wrote, so someone can reply. Only Irwin can read messages; group leaders and facilitators can’t. When a message arrives he gets an email saying only its topic and language, never your name or what you wrote.',
    es: 'Guardamos tu nombre, cómo contactarte y lo que escribiste, para que alguien pueda responderte. Solo Irwin puede leer los mensajes; los líderes de grupo y los facilitadores no. Cuando llega un mensaje, él recibe un correo que dice solo el tema y el idioma, nunca tu nombre ni lo que escribiste.',
    pt: 'Guardamos seu nome, como falar com você e o que você escreveu, para que alguém possa responder. Só o Irwin pode ler as mensagens; líderes de grupo e facilitadores não. Quando chega uma mensagem, ele recebe um e-mail dizendo só o tema e o idioma, nunca seu nome nem o que você escreveu.',
  },
  suggest: { en: 'If you suggest an edit', es: 'Si sugieres una corrección', pt: 'Se você sugerir uma correção' },
  suggestP: {
    en: 'We keep what you wrote, the page it was about and your account’s name, so a person can check it. Only Encounter’s admins can see suggestions. They aren’t published or emailed anywhere, and deleting your account deletes them.',
    es: 'Guardamos lo que escribiste, la página a la que se refiere y el nombre de tu cuenta, para que una persona lo revise. Solo los administradores de Encounter pueden ver las sugerencias. No se publican ni se envían por correo, y al borrar tu cuenta se borran.',
    pt: 'Guardamos o que você escreveu, a página a que se refere e o nome da sua conta, para que uma pessoa possa conferir. Só os administradores do Encounter podem ver as sugestões. Elas não são publicadas nem enviadas por e-mail, e excluir sua conta as exclui.',
  },
  cookies: { en: 'Cookies', es: 'Cookies', pt: 'Cookies' },
  cookiesP: {
    en: 'One to keep you signed in, one to remember your language. If you sign in with Google, one more lasts ten minutes, only to make sure the sign-in that comes back is the one you started. Your light or dark choice stays in your own browser.',
    es: 'Una para mantener tu sesión abierta y otra para recordar tu idioma. Si entras con Google, otra dura diez minutos, solo para asegurar que la entrada que regresa es la que tú empezaste. Tu elección de modo claro u oscuro se queda en tu propio navegador.',
    pt: 'Um para manter você conectado e outro para lembrar seu idioma. Se você entrar com o Google, mais um dura dez minutos, só para garantir que a entrada que volta é a que você começou. Sua escolha de modo claro ou escuro fica no seu próprio navegador.',
  },
  deleting: { en: 'Deleting everything', es: 'Borrar todo', pt: 'Apagar tudo' },
  del1: { en: 'You can delete your account from', es: 'Puedes borrar tu cuenta desde', pt: 'Você pode excluir sua conta pela' },
  yourPage: { en: 'your page', es: 'tu página', pt: 'sua página' },
  del2: {
    en: 'at any time. That removes your account, progress, notes and stage at once. Messages you sent are kept so the conversation can be closed properly, but they’re no longer linked to an account; ask and we’ll remove them too.',
    es: 'cuando quieras. Eso elimina de una vez tu cuenta, tu avance, tus notas y tu etapa. Los mensajes que enviaste se conservan para poder cerrar bien la conversación, pero ya no quedan ligados a ninguna cuenta; pídelo y también los borramos.',
    pt: 'quando quiser. Isso remove de uma vez sua conta, seu progresso, suas notas e sua etapa. As mensagens que você enviou ficam guardadas para encerrar bem a conversa, mas deixam de estar ligadas a uma conta; peça e também as apagamos.',
  },
} satisfies Record<string, L>;

export default async function Privacy() {
  const lang = await getLang();
  const c = (k: keyof typeof COPY) => pick(COPY[k], lang);
  return (
    <div className="shell">
      <PageHeader kicker={pick(TITLE, lang)} title={c('heading')} dek={c('intro')} />
      <div className="paper rise rise-1 mt-10 rounded-surface p-6 sm:p-10">
        <div className="prose">
          <h2>{c('reading')}</h2>
          <p>{c('readingP')}</p>
          <p data-privacy-counting>{c('countingP')}</p>
          <h2>{c('account')}</h2>
          <ul>
            <li><strong>{c('a1b')}</strong> {c('a1')}</li>
            <li><strong>{c('a2b')}</strong>{c('a2')}</li>
            <li><strong>{c('a3b')}</strong> {c('a3')}</li>
            <li><strong>{c('a4b')}</strong>{c('a4')}</li>
            <li><strong>{c('a5b')}</strong> {c('a5')}</li>
          </ul>
          <h2>{c('group')}</h2>
          <p>{c('groupP')} {c('groupStudyP')}</p>
          <h2>{c('message')}</h2>
          <p>{c('messageP')}</p>
          <h2>{c('suggest')}</h2>
          <p>{c('suggestP')}</p>
          <h2>{c('cookies')}</h2>
          <p>{c('cookiesP')}</p>
          <h2>{c('deleting')}</h2>
          <p>
            {c('del1')} <Link href={lhref(lang, '/account')}>{c('yourPage')}</Link> {c('del2')}
          </p>
      </div>
      </div>
    </div>
  );
}
