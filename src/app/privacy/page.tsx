import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { seo } from '@/lib/seo';

type L = Record<Lang, string>;
const TITLE: L = { en: 'Privacy', es: 'Privacidad', pt: 'Privacidade' };

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(TITLE, lang);
  return { title, ...seo('/privacy', lang, { title }) };
}

/**
 * The notice, one block per language. Portuguese follows the Spanish structure.
 *
 * Every line here is checked against the code (critic panel F210, F235): who can open what is
 * src/lib/access.ts; what an account stores is the schema in src/lib/migrations.ts; who reads
 * Talk is #36 (admin only, topic-only alert); retention is purge() in src/lib/auth.ts (#50) and
 * the backup script in scripts/backup (#39, docs/OPS.md). tests/privacy.test.ts fails when a new
 * table holding a user_id appears without a line here. Change the code, change this page.
 */
const COPY = {
  heading: { en: 'What we keep, and why', es: 'Qué guardamos, y por qué', pt: 'O que guardamos, e por quê' },
  intro: {
    en: 'Faith is personal, and some of what people bring here is the most private thing they have. We keep as little as we can, we never sell or share it, and you can delete it. This page says exactly what that means.',
    es: 'La fe es algo personal, y parte de lo que la gente trae aquí es lo más privado que tiene. Guardamos lo menos posible, nunca lo vendemos ni lo compartimos, y puedes borrarlo. Esta página dice exactamente qué significa eso.',
    pt: 'A fé é pessoal, e parte do que as pessoas trazem aqui é o que elas têm de mais íntimo. Guardamos o mínimo possível, nunca vendemos nem compartilhamos, e você pode apagar. Esta página diz exatamente o que isso significa.',
  },
  glance: { en: 'At a glance', es: 'De un vistazo', pt: 'Num relance' },
  colWhat: { en: 'What', es: 'Qué', pt: 'O quê' },
  colWho: { en: 'Who can see it', es: 'Quién puede verlo', pt: 'Quem pode ver' },
  colHow: { en: 'How long we keep it', es: 'Cuánto tiempo lo guardamos', pt: 'Por quanto tempo guardamos' },
  g1: { en: 'Your account: name, email, language', es: 'Tu cuenta: nombre, correo, idioma', pt: 'Sua conta: nome, e-mail, idioma' },
  g1who: { en: 'You, and Irwin as the site’s admin', es: 'Tú, e Irwin como administrador del sitio', pt: 'Você, e o Irwin como administrador do site' },
  g1how: { en: 'Until you delete your account', es: 'Hasta que borres tu cuenta', pt: 'Até você excluir sua conta' },
  g2: { en: 'Your notes and study notebook', es: 'Tus notas y tu cuaderno de estudio', pt: 'Suas notas e seu caderno de estudo' },
  g2who: { en: 'Only you, in the app', es: 'Solo tú, en la aplicación', pt: 'Só você, no aplicativo' },
  g2how: { en: 'Until you delete them or your account', es: 'Hasta que las borres o borres tu cuenta', pt: 'Até você apagá-las ou excluir sua conta' },
  g3: { en: 'Where you are with following Jesus', es: 'Dónde estás en cuanto a seguir a Jesús', pt: 'Onde você está em relação a seguir Jesus' },
  g3who: { en: 'Only you. The admin sees totals, never names', es: 'Solo tú. El administrador ve totales, nunca nombres', pt: 'Só você. O administrador vê totais, nunca nomes' },
  g3how: { en: 'Until you change it, pick “I’d rather not say”, or delete your account', es: 'Hasta que la cambies, elijas «Prefiero no decirlo» o borres tu cuenta', pt: 'Até você mudar, escolher “Prefiro não dizer” ou excluir sua conta' },
  g4: { en: 'Course sessions you’ve marked done', es: 'Sesiones del curso que marcaste como hechas', pt: 'Sessões do curso que você marcou como feitas' },
  g4who: { en: 'You, and the facilitator of a group you join', es: 'Tú, y el facilitador de un grupo al que te unas', pt: 'Você, e o facilitador de um grupo em que você entrar' },
  g4how: { en: 'Until you delete your account', es: 'Hasta que borres tu cuenta', pt: 'Até você excluir sua conta' },
  g5: { en: 'A message you send through Talk', es: 'Un mensaje que envías en Habla con alguien', pt: 'Uma mensagem que você envia pelo Fale com alguém' },
  g5who: { en: 'Only Irwin', es: 'Solo Irwin', pt: 'Só o Irwin' },
  g5how: { en: 'Until you ask us to remove it', es: 'Hasta que nos pidas borrarlo', pt: 'Até você pedir para apagarmos' },
  g6: { en: 'Encrypted backups (being set up)', es: 'Copias cifradas (en preparación)', pt: 'Cópias criptografadas (em preparação)' },
  g6who: { en: 'Nobody, unless we have to recover from a failure', es: 'Nadie, salvo que tengamos que recuperarnos de una falla', pt: 'Ninguém, a não ser que precisemos nos recuperar de uma falha' },
  g6how: { en: 'Planned: daily copies for 14 days, weekly copies for 8 weeks', es: 'Previsto: copias diarias por 14 días, semanales por 8 semanas', pt: 'Previsto: cópias diárias por 14 dias, semanais por 8 semanas' },
  reading: { en: 'Reading', es: 'Leer', pt: 'Ler' },
  readingP: {
    en: 'Most of Encounter is open without an account: the home page, About, Talk, every Hard Question in full, the practices, the course overview and Session 1, Reading the Bible Well with its Lesson 1, the Library’s index and sections, and search. A free account opens the rest: Sessions 2 to 13, the other lessons, the full Library articles, the study notebook and word study. Reading without an account stores nothing about you. We use no analytics or advertising trackers, and no page here loads anything from another company’s servers.',
    es: 'Casi todo Encounter está abierto sin cuenta: el inicio, Acerca de, Habla con alguien, cada Pregunta difícil completa, las prácticas, el resumen del curso y la sesión 1, Leer bien la Biblia con su lección 1, el índice y las secciones de la biblioteca, y la búsqueda. Una cuenta gratis abre el resto: las sesiones 2 a 13, las demás lecciones, los artículos completos de la biblioteca, el cuaderno de estudio y el estudio de palabras. Leer sin cuenta no guarda nada sobre ti. No usamos analíticas ni rastreadores de publicidad, y ninguna página carga nada de los servidores de otra empresa.',
    pt: 'Quase todo o Encounter é aberto sem conta: o início, Sobre, Fale com alguém, cada Pergunta difícil completa, as práticas, o resumo do curso e a sessão 1, Ler bem a Bíblia com sua lição 1, o índice e as seções da biblioteca, e a busca. Uma conta grátis abre o resto: as sessões 2 a 13, as outras lições, os artigos completos da biblioteca, o caderno de estudo e o estudo de palavras. Ler sem conta não guarda nada sobre você. Não usamos análises nem rastreadores de publicidade, e nenhuma página carrega nada dos servidores de outra empresa.',
  },
  account: { en: 'If you create an account', es: 'Si creas una cuenta', pt: 'Se você criar uma conta' },
  a1b: { en: 'Your name, email and a scrambled form of your password.', es: 'Tu nombre, tu correo y una forma cifrada de tu contraseña.', pt: 'Seu nome, seu e-mail e uma forma cifrada da sua senha.' },
  a1: {
    en: 'We can’t see your password. We also keep your language, when you joined and when you last signed in.',
    es: 'No podemos ver tu contraseña. También guardamos tu idioma, cuándo te uniste y cuándo entraste por última vez.',
    pt: 'Não conseguimos ver sua senha. Também guardamos seu idioma, quando você entrou e quando acessou pela última vez.',
  },
  a2b: { en: 'What you’ve marked as done', es: 'Lo que has marcado como hecho', pt: 'O que você marcou como feito' },
  a2: { en: ', so we can show you where you are.', es: ', para mostrarte dónde vas.', pt: ', para mostrar onde você está.' },
  a3b: { en: 'Your notes and your study notebook.', es: 'Tus notas y tu cuaderno de estudio.', pt: 'Suas notas e seu caderno de estudo.' },
  a3: {
    en: 'Private to you: no facilitator or group can see them, and no page in the app shows them to anyone else. They’re stored on our server as ordinary text, not encrypted, so the person who runs the database (Irwin) could technically open them. He doesn’t, and we never share them.',
    es: 'Son privados: ningún facilitador ni grupo puede verlos, y ninguna página de la aplicación se los muestra a nadie más. Se guardan en nuestro servidor como texto normal, sin cifrar, así que la persona que administra la base de datos (Irwin) técnicamente podría abrirlos. No lo hace, y nunca los compartimos.',
    pt: 'São privados: nenhum facilitador ou grupo pode vê-los, e nenhuma página do aplicativo os mostra para mais ninguém. Ficam no nosso servidor como texto comum, sem criptografia, então a pessoa que cuida do banco de dados (o Irwin) tecnicamente poderia abri-los. Ele não faz isso, e nunca os compartilhamos.',
  },
  a6b: { en: 'The days you check in on a practice', es: 'Los días que registras una práctica', pt: 'Os dias em que você registra uma prática' },
  a6: { en: ', to show your week. No facilitator or group sees them.', es: ', para mostrarte tu semana. Ningún facilitador ni grupo los ve.', pt: ', para mostrar sua semana. Nenhum facilitador ou grupo vê.' },
  a7b: { en: 'Where you left off', es: 'Dónde te quedaste', pt: 'Onde você parou' },
  a7: { en: ': the last lesson and Library article you opened, so your page can say “pick up here.”', es: ': la última lección y el último artículo de la biblioteca que abriste, para que tu página te diga «sigue aquí».', pt: ': a última lição e o último artigo da biblioteca que você abriu, para sua página dizer “continue daqui”.' },
  a4b: { en: 'Where you are with following Jesus', es: 'Dónde estás en cuanto a seguir a Jesús', pt: 'Onde você está em relação a seguir Jesus' },
  a4: {
    en: ', only if you choose to say. It’s for you, not a scoreboard. Choosing “I’d rather not say” deletes it. The admin sees only how many people chose “Ready to start” or “Following,” never who.',
    es: ', solo si decides decirlo. Es para ti, no es un marcador. Elegir «Prefiero no decirlo» la borra. El administrador solo ve cuántas personas eligieron «Listo para empezar» o «Siguiéndolo», nunca quiénes.',
    pt: ', só se você quiser dizer. É para você, não um placar. Escolher “Prefiro não dizer” apaga a resposta. O administrador só vê quantas pessoas escolheram “Pronto para começar” ou “Seguindo”, nunca quem.',
  },
  a8b: { en: 'Each place you’re signed in.', es: 'Cada lugar donde tienes la sesión abierta.', pt: 'Cada lugar em que você está conectado.' },
  a8: {
    en: 'A random sign-in key, kept only in scrambled form, and the browser name your device reports, so sign-ins can be told apart. A sign-in lasts 60 days and renews while you use the site. Signing out ends it at once, and expired ones are deleted automatically.',
    es: 'Una clave de entrada al azar, guardada solo en forma cifrada, y el nombre del navegador que reporta tu dispositivo, para distinguir una entrada de otra. Una sesión dura 60 días y se renueva mientras usas el sitio. Cerrar sesión la termina de inmediato, y las vencidas se borran solas.',
    pt: 'Uma chave de acesso aleatória, guardada só em forma cifrada, e o nome do navegador que seu aparelho informa, para diferenciar um acesso de outro. Um acesso dura 60 dias e se renova enquanto você usa o site. Sair encerra na hora, e os vencidos são apagados automaticamente.',
  },
  a5b: { en: 'If you sign in with Google:', es: 'Si entras con Google:', pt: 'Se você entrar com o Google:' },
  a5: {
    en: 'Google tells us your name, your email and an ID number for your Google account, so we know it’s you next time. We ask for nothing else. We never see your Google password, contacts, files or anything in your Google account, and Google isn’t told what you read here. You can disconnect it from your page.',
    es: 'Google nos da tu nombre, tu correo y un número que identifica tu cuenta de Google, para reconocerte la próxima vez. No pedimos nada más. Nunca vemos tu contraseña de Google, tus contactos, tus archivos ni nada de tu cuenta de Google, y Google no se entera de lo que lees aquí. Puedes desconectarlo desde tu página.',
    pt: 'O Google nos informa seu nome, seu e-mail e um número que identifica sua conta do Google, para reconhecermos você da próxima vez. Não pedimos mais nada. Nunca vemos sua senha do Google, seus contatos, seus arquivos nem nada da sua conta do Google, e o Google não fica sabendo o que você lê aqui. Você pode desconectá-lo pela sua página.',
  },
  a9b: { en: 'If you reset your password:', es: 'Si restableces tu contraseña:', pt: 'Se você redefinir sua senha:' },
  a9: {
    en: 'the link works once, for an hour (24 hours if an admin makes it for you). We keep only a scrambled form of it, and delete the record after 7 days.',
    es: 'el enlace funciona una vez, durante una hora (24 horas si te lo crea un administrador). Guardamos solo una forma cifrada, y borramos el registro después de 7 días.',
    pt: 'o link funciona uma vez, por uma hora (24 horas se um administrador criar para você). Guardamos só uma forma cifrada, e apagamos o registro depois de 7 dias.',
  },
  group: { en: 'If you join a group', es: 'Si te unes a un grupo', pt: 'Se você entrar em um grupo' },
  groupP: {
    en: 'The group’s facilitator can see your name and which course sessions you’ve marked done. Not your notes, and not your answer to where you are with following Jesus. You can leave a group at any time from your page.',
    es: 'El facilitador del grupo puede ver tu nombre y qué sesiones del curso marcaste como hechas. No tus notas, ni tu respuesta sobre dónde estás en cuanto a seguir a Jesús. Puedes salir de un grupo cuando quieras desde tu página.',
    pt: 'O facilitador do grupo pode ver seu nome e quais sessões do curso você marcou como feitas. Não suas notas, nem sua resposta sobre onde você está em relação a seguir Jesus. Você pode sair de um grupo quando quiser pela sua página.',
  },
  message: { en: 'If you send a message', es: 'Si envías un mensaje', pt: 'Se você enviar uma mensagem' },
  messageP: {
    en: 'We keep your name, how to reach you, and what you wrote, so someone can reply. Only Irwin can read messages; group leaders and facilitators can’t. When a message arrives he gets an email saying only its topic and language, never your name or what you wrote.',
    es: 'Guardamos tu nombre, cómo contactarte y lo que escribiste, para que alguien pueda responderte. Solo Irwin puede leer los mensajes; los líderes de grupo y los facilitadores no. Cuando llega un mensaje, él recibe un correo que dice solo el tema y el idioma, nunca tu nombre ni lo que escribiste.',
    pt: 'Guardamos seu nome, como falar com você e o que você escreveu, para que alguém possa responder. Só o Irwin pode ler as mensagens; líderes de grupo e facilitadores não. Quando chega uma mensagem, ele recebe um e-mail dizendo só o tema e o idioma, nunca seu nome nem o que você escreveu.',
  },
  cookies: { en: 'Cookies', es: 'Cookies', pt: 'Cookies' },
  cookiesP: {
    en: 'One to keep you signed in, one to remember your language. If you sign in with Google, one more lasts ten minutes, only to make sure the sign-in that comes back is the one you started.',
    es: 'Una para mantener tu sesión abierta y otra para recordar tu idioma. Si entras con Google, otra dura diez minutos, solo para asegurar que la entrada que regresa es la que tú empezaste.',
    pt: 'Um para manter você conectado e outro para lembrar seu idioma. Se você entrar com o Google, mais um dura dez minutos, só para garantir que a entrada que volta é a que você começou.',
  },
  browserP: {
    en: 'A few things stay in your own browser and never reach us: your light or dark choice, where you stopped in a video, and a copy of a note you’re typing until it’s saved. Signing out clears those note copies.',
    es: 'Algunas cosas se quedan en tu propio navegador y nunca nos llegan: tu elección de modo claro u oscuro, dónde te quedaste en un video, y una copia de la nota que estás escribiendo hasta que se guarda. Cerrar sesión borra esas copias.',
    pt: 'Algumas coisas ficam no seu próprio navegador e nunca chegam até nós: sua escolha de modo claro ou escuro, onde você parou num vídeo, e uma cópia da nota que você está escrevendo até ela ser salva. Sair da conta apaga essas cópias.',
  },
  processors: { en: 'Who handles it for us', es: 'Quién lo maneja por nosotros', pt: 'Quem cuida disso para nós' },
  procRailwayB: { en: 'Railway', es: 'Railway', pt: 'Railway' },
  procRailway: {
    en: 'hosts the site and its database. Everything on this page that we keep is stored on Railway’s servers.',
    es: 'aloja el sitio y su base de datos. Todo lo que guardamos, según esta página, está en los servidores de Railway.',
    pt: 'hospeda o site e o banco de dados. Tudo o que guardamos, conforme esta página, fica nos servidores da Railway.',
  },
  procGoogleB: { en: 'Google', es: 'Google', pt: 'Google' },
  procGoogle: {
    en: 'runs Sign in with Google, if you use it, and sends the emails the site sends, such as password reset links, through our Google Workspace account. An email from us passes through Google like any Gmail message.',
    es: 'opera la entrada con Google, si la usas, y envía los correos del sitio, como los enlaces para restablecer la contraseña, desde nuestra cuenta de Google Workspace. Un correo nuestro pasa por Google como cualquier mensaje de Gmail.',
    pt: 'opera o acesso com o Google, se você usar, e envia os e-mails do site, como os links para redefinir a senha, pela nossa conta do Google Workspace. Um e-mail nosso passa pelo Google como qualquer mensagem do Gmail.',
  },
  procBackupB: { en: 'Backups', es: 'Copias de seguridad', pt: 'Cópias de segurança' },
  procBackup: {
    en: 'are being set up. When they’re running, each copy will be encrypted before it’s written anywhere and kept on Irwin’s computer, off Railway, so the site can be recovered after a failure. Only the backup key will open them. Until then, we keep no copies of our own outside Railway.',
    es: 'se están preparando. Cuando funcionen, cada copia se cifrará antes de escribirse en cualquier lugar y se guardará en la computadora de Irwin, fuera de Railway, para poder recuperar el sitio después de una falla. Solo la clave de las copias podrá abrirlas. Mientras tanto, no guardamos copias propias fuera de Railway.',
    pt: 'estão sendo preparadas. Quando estiverem funcionando, cada cópia será criptografada antes de ser gravada em qualquer lugar e ficará no computador do Irwin, fora da Railway, para o site poder ser recuperado depois de uma falha. Só a chave das cópias vai abri-las. Até lá, não guardamos cópias próprias fora da Railway.',
  },
  procNone: {
    en: 'Nobody else. No analytics, advertising or tracking companies, and we never sell or share your data.',
    es: 'Nadie más. Ninguna empresa de analíticas, publicidad o rastreo, y nunca vendemos ni compartimos tus datos.',
    pt: 'Mais ninguém. Nenhuma empresa de análise, publicidade ou rastreamento, e nunca vendemos nem compartilhamos seus dados.',
  },
  keep: { en: 'How long we keep things', es: 'Cuánto tiempo guardamos las cosas', pt: 'Por quanto tempo guardamos as coisas' },
  k1: {
    en: 'Your account and everything in it: until you delete it.',
    es: 'Tu cuenta y todo lo que tiene: hasta que la borres.',
    pt: 'Sua conta e tudo o que está nela: até você excluir.',
  },
  k2: {
    en: 'Sign-ins: 60 days, renewed while you use the site. Password reset records: deleted after 7 days.',
    es: 'Sesiones: 60 días, renovados mientras usas el sitio. Registros de restablecimiento de contraseña: se borran después de 7 días.',
    pt: 'Acessos: 60 dias, renovados enquanto você usa o site. Registros de redefinição de senha: apagados depois de 7 dias.',
  },
  k3: {
    en: 'To slow down password guessing, the server counts failed sign-ins by network address and email for up to an hour, in memory only. It’s never written down.',
    es: 'Para frenar a quien intente adivinar contraseñas, el servidor cuenta las entradas fallidas por dirección de red y correo hasta por una hora, solo en memoria. Nunca se guarda.',
    pt: 'Para frear quem tenta adivinhar senhas, o servidor conta os acessos que falharam por endereço de rede e e-mail por até uma hora, só na memória. Nunca é gravado.',
  },
  k4: {
    en: 'Backups, once they’re running: one a day kept for 14 days, and one a week kept for 8 weeks, then deleted. So anything you delete will be gone from the site at once, and from every backup within about eight weeks. Until then, what you delete is gone from our database at once.',
    es: 'Copias de seguridad, cuando funcionen: una diaria que se guarda 14 días, y una semanal que se guarda 8 semanas, y luego se borran. Así que lo que borres desaparecerá del sitio de inmediato, y de todas las copias en unas ocho semanas. Mientras tanto, lo que borras desaparece de nuestra base de datos de inmediato.',
    pt: 'Cópias de segurança, quando estiverem funcionando: uma por dia guardada por 14 dias, e uma por semana guardada por 8 semanas, depois apagadas. Então o que você apagar some do site na hora, e de todas as cópias em cerca de oito semanas. Até lá, o que você apaga some do nosso banco de dados na hora.',
  },
  k5: {
    en: 'When something breaks, the team gets an email naming the page and the error. Never your details, and never anything you wrote.',
    es: 'Cuando algo falla, el equipo recibe un correo con la página y el error. Nunca tus datos, y nunca nada de lo que escribiste.',
    pt: 'Quando algo quebra, a equipe recebe um e-mail com a página e o erro. Nunca seus dados, e nunca nada do que você escreveu.',
  },
  deleting: { en: 'Deleting everything', es: 'Borrar todo', pt: 'Apagar tudo' },
  del1: { en: 'You can delete your account from', es: 'Puedes borrar tu cuenta desde', pt: 'Você pode excluir sua conta pela' },
  yourPage: { en: 'your page', es: 'tu página', pt: 'sua página' },
  del2: {
    en: 'at any time. That removes your account, progress, notes, study notebook, practice days, where you left off, your answer and your group memberships at once. Messages you sent are kept so the conversation can be closed properly, but they’re no longer linked to an account; ask and we’ll remove them too.',
    es: 'cuando quieras. Eso elimina de una vez tu cuenta, tu avance, tus notas, tu cuaderno de estudio, tus días de práctica, dónde te quedaste, tu respuesta y tus grupos. Los mensajes que enviaste se conservan para poder cerrar bien la conversación, pero ya no quedan ligados a ninguna cuenta; pídelo y también los borramos.',
    pt: 'quando quiser. Isso remove de uma vez sua conta, seu progresso, suas notas, seu caderno de estudo, seus dias de prática, onde você parou, sua resposta e seus grupos. As mensagens que você enviou ficam guardadas para encerrar bem a conversa, mas deixam de estar ligadas a uma conta; peça e também as apagamos.',
  },
  ask1: { en: 'Questions about your data, or want a message removed?', es: '¿Preguntas sobre tus datos, o quieres que borremos un mensaje?', pt: 'Dúvidas sobre seus dados, ou quer que apaguemos uma mensagem?' },
  ask2: { en: 'Tell us here', es: 'Dínoslo aquí', pt: 'Fale com a gente aqui' },
} satisfies Record<string, L>;

const GLANCE = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'] as const;

export default async function Privacy() {
  const lang = await getLang();
  const c = (k: keyof typeof COPY) => pick(COPY[k], lang);
  return (
    <div className="shell">
      <PageHeader kicker={pick(TITLE, lang)} title={c('heading')} dek={c('intro')} />

      <section className="paper rise rise-1 mt-10 rounded-surface p-5 sm:p-8" aria-labelledby="glance">
        <h2 id="glance" className="kicker kicker-accent flex items-center gap-2"><ShieldCheck size={14} aria-hidden="true" /> {c('glance')}</h2>
        <table className="glance mt-5">
          <thead>
            <tr>
              <th scope="col">{c('colWhat')}</th>
              <th scope="col">{c('colWho')}</th>
              <th scope="col">{c('colHow')}</th>
            </tr>
          </thead>
          <tbody>
            {GLANCE.map((g) => (
              <tr key={g}>
                <th scope="row">{c(g)}</th>
                <td data-label={c('colWho')}>{c(`${g}who`)}</td>
                <td data-label={c('colHow')}>{c(`${g}how`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="paper rise rise-2 mt-6 rounded-surface p-6 sm:p-10">
        <div className="prose">
          <h2>{c('reading')}</h2>
          <p>{c('readingP')}</p>
          <h2>{c('account')}</h2>
          <ul>
            <li><strong>{c('a1b')}</strong> {c('a1')}</li>
            <li><strong>{c('a2b')}</strong>{c('a2')}</li>
            <li><strong>{c('a3b')}</strong> {c('a3')}</li>
            <li><strong>{c('a6b')}</strong>{c('a6')}</li>
            <li><strong>{c('a7b')}</strong>{c('a7')}</li>
            <li><strong>{c('a4b')}</strong>{c('a4')}</li>
            <li><strong>{c('a8b')}</strong> {c('a8')}</li>
            <li><strong>{c('a5b')}</strong> {c('a5')}</li>
            <li><strong>{c('a9b')}</strong> {c('a9')}</li>
          </ul>
          <h2>{c('group')}</h2>
          <p>{c('groupP')}</p>
          <h2>{c('message')}</h2>
          <p>{c('messageP')}</p>
          <h2>{c('cookies')}</h2>
          <p>{c('cookiesP')}</p>
          <p>{c('browserP')}</p>
          <h2>{c('processors')}</h2>
          <ul>
            <li><strong>{c('procRailwayB')}</strong> {c('procRailway')}</li>
            <li><strong>{c('procGoogleB')}</strong> {c('procGoogle')}</li>
            <li><strong>{c('procBackupB')}</strong> {c('procBackup')}</li>
          </ul>
          <p>{c('procNone')}</p>
          <h2>{c('keep')}</h2>
          <ul>
            <li>{c('k1')}</li>
            <li>{c('k2')}</li>
            <li>{c('k3')}</li>
            <li>{c('k4')}</li>
            <li>{c('k5')}</li>
          </ul>
          <h2>{c('deleting')}</h2>
          <p>
            {c('del1')} <Link href="/account">{c('yourPage')}</Link> {c('del2')}
          </p>
          <p>
            {c('ask1')} <Link href="/talk">{c('ask2')}</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
