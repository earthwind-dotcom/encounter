import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { GROUP_PRIVACY } from '@/lib/join';
import { SAFE_LINK, SAFEGUARDING_PATH } from '@/lib/safeguarding';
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

/**
 * The notice, one block per language. Portuguese follows the Spanish structure.
 *
 * Every line here is checked against the code (critic panel F210, F235): who can open what is
 * src/lib/access.ts; what an account stores is the schema in src/lib/migrations.ts; who reads
 * Talk is #36 (admin only, topic-only alert); retention is purge() in src/lib/auth.ts (#50) and
 * docs/OPS.md for backups (encrypted, newest 14 daily and 8 weekly: procBackup and k4). tests/privacy.test.ts fails when a new
 * table holding a user_id appears without a line here. Lesson films are procCloudflare: they are kept in our
 * own bucket there (src/lib/media.ts), the player (src/components/lms/lesson-film.tsx) asks it for nothing
 * before play, and our cookies are never sent to it; tests/lesson-video.test.ts holds this page to that.
 * Change the code, change this page.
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
  g3who: { en: 'You and the site’s admin. Never facilitators or groups', es: 'Tú y el administrador del sitio. Nunca facilitadores ni grupos', pt: 'Você e o administrador do site. Nunca facilitadores ou grupos' },
  g3how: { en: 'Until you change it, pick “I’d rather not say”, or delete your account', es: 'Hasta que la cambies, elijas «Prefiero no decirlo» o borres tu cuenta', pt: 'Até você mudar, escolher “Prefiro não dizer” ou excluir sua conta' },
  g4: { en: 'Sessions or lessons you’ve marked done, and whether you came to a group meeting', es: 'Sesiones o lecciones que marcaste como hechas, y si viniste a una reunión de grupo', pt: 'Sessões ou lições que você marcou como feitas, e se você veio a um encontro do grupo' },
  g4who: { en: 'You, the leaders of a group you join, and the site’s admin', es: 'Tú, quienes dirigen un grupo al que te unas, y el administrador del sitio', pt: 'Você, quem conduz um grupo em que você entrar, e o administrador do site' },
  g4how: { en: 'Until you delete your account; a group’s register, until you leave the group', es: 'Hasta que borres tu cuenta; la lista de un grupo, hasta que salgas del grupo', pt: 'Até você excluir sua conta; a lista de um grupo, até você sair do grupo' },
  g5: { en: 'A message you send through Talk', es: 'Un mensaje que envías en Habla con alguien', pt: 'Uma mensagem que você envia pelo Fale com alguém' },
  g5who: { en: 'Only Irwin', es: 'Solo Irwin', pt: 'Só o Irwin' },
  g5how: { en: 'Until you ask us to remove it', es: 'Hasta que nos pidas borrarlo', pt: 'Até você pedir para apagarmos' },
  g6: { en: 'What you post in a group’s forum', es: 'Lo que publicas en el foro de un grupo', pt: 'O que você publica no fórum de um grupo' },
  g6who: { en: 'Everyone in that group, now or later, its leaders, and the site’s admin', es: 'Todos en ese grupo, ahora o después, quienes lo dirigen y el administrador del sitio', pt: 'Todos naquele grupo, agora ou depois, quem o conduz e o administrador do site' },
  g6how: { en: 'Until you delete it or your account, even if you leave the group', es: 'Hasta que lo borres o borres tu cuenta, aunque salgas del grupo', pt: 'Até você apagar ou excluir sua conta, mesmo se sair do grupo' },
  g7: { en: 'When you sign in, and when an admin opens your page or changes your role', es: 'Cuándo entras, y cuándo un administrador abre tu página o cambia tu rol', pt: 'Quando você entra, e quando um administrador abre sua página ou muda seu papel' },
  g7who: { en: 'Only the site’s admins', es: 'Solo los administradores del sitio', pt: 'Só os administradores do site' },
  g7how: { en: 'One year, as account numbers only', es: 'Un año, solo como números de cuenta', pt: 'Um ano, só como números de conta' },
  reading: { en: 'Reading', es: 'Leer', pt: 'Ler' },
  readingP: {
    en: 'Most of Encounter is open without an account: the home page, About, Talk, every Hard Question in full, the practices, the course overview and Session 1, On Its Own Terms with its Lesson 1, the Library’s index and sections, and search. A free account opens the rest: Sessions 2 to 13, the other lessons, the full Library articles, the study notebook and word study. Reading without an account stores nothing about you. We don’t run advertising trackers, and no page here loads anything from another company’s servers.',
    es: 'Casi todo Encounter está abierto sin cuenta: el inicio, Acerca de, Habla con alguien, cada Pregunta difícil completa, las prácticas, el resumen del curso y la sesión 1, En sus propios términos con su lección 1, el índice y las secciones de la biblioteca, y la búsqueda. Una cuenta gratis abre el resto: las sesiones 2 a 13, las demás lecciones, los artículos completos de la biblioteca, el cuaderno de estudio y el estudio de palabras. Leer sin cuenta no guarda nada sobre ti. No usamos rastreadores de publicidad, y ninguna página carga nada de los servidores de otra empresa.',
    pt: 'Quase todo o Encounter é aberto sem conta: o início, Sobre, Fale com alguém, cada Pergunta difícil completa, as práticas, o resumo do curso e a sessão 1, Nos termos dela com sua lição 1, o índice e as seções da biblioteca, e a busca. Uma conta grátis abre o resto: as sessões 2 a 13, as outras lições, os artigos completos da biblioteca, o caderno de estudo e o estudo de palavras. Ler sem conta não guarda nada sobre você. Não usamos rastreadores de publicidade, e nenhuma página carrega nada dos servidores de outra empresa.',
  },
  countingP: {
    en: 'We count visits, not visitors. Each day we add up how often a page was opened or read to the end, and how often a session, lesson or practice was marked done, by language. Those tallies carry no name, account, address or device, so they can’t lead back to you, and we never count anyone’s answer about following Jesus or what a message is about. If your browser sends Do Not Track or Global Privacy Control, nothing is counted.',
    es: 'Contamos visitas, no visitantes. Cada día sumamos cuántas veces se abrió una página o se leyó hasta el final, y cuántas veces se marcó como hecha una sesión, una lección o una práctica, por idioma. Esos conteos no llevan nombre, cuenta, dirección ni dispositivo, así que no pueden llevar a ti, y nunca contamos la respuesta de nadie sobre seguir a Jesús ni de qué trata un mensaje. Si tu navegador envía Do Not Track o Global Privacy Control, no se cuenta nada.',
    pt: 'Contamos visitas, não visitantes. A cada dia somamos quantas vezes uma página foi aberta ou lida até o fim, e quantas vezes uma sessão, lição ou prática foi marcada como feita, por idioma. Essas contagens não levam nome, conta, endereço nem aparelho, então não podem levar até você, e nunca contamos a resposta de ninguém sobre seguir Jesus nem o assunto de uma mensagem. Se o seu navegador envia Do Not Track ou Global Privacy Control, nada é contado.',
  },
  account: { en: 'If you create an account', es: 'Si creas una cuenta', pt: 'Se você criar uma conta' },
  a1b: { en: 'Your name, email and a scrambled form of your password.', es: 'Tu nombre, tu correo y una forma cifrada de tu contraseña.', pt: 'Seu nome, seu e-mail e uma forma cifrada da sua senha.' },
  a1: {
    en: 'We can’t see your password. We also keep your language, when you joined and when you last signed in.',
    es: 'No podemos ver tu contraseña. También guardamos tu idioma, cuándo te uniste y cuándo entraste por última vez.',
    pt: 'Não conseguimos ver sua senha. Também guardamos seu idioma, quando você entrou e quando acessou pela última vez.',
  },
  a2b: { en: 'What you’ve marked as done', es: 'Lo que has marcado como hecho', pt: 'O que você marcou como feito' },
  a2: {
    en: ', so we can show you where you are. The site’s admin can see which sessions and lessons you’ve completed and when, which Hard Questions and Library articles you’ve marked read, which groups you’re in, and when you were last active. Not what you wrote: your notes, notebook and messages stay out of that view.',
    es: ', para mostrarte dónde vas. El administrador del sitio puede ver qué sesiones y lecciones completaste y cuándo, qué Preguntas difíciles y artículos de la biblioteca marcaste como leídos, en qué grupos estás y cuándo estuviste activo por última vez. No lo que escribiste: tus notas, tu cuaderno y tus mensajes quedan fuera de esa vista.',
    pt: ', para mostrar onde você está. O administrador do site pode ver quais sessões e lições você concluiu e quando, quais Perguntas difíceis e artigos da biblioteca você marcou como lidos, em quais grupos você está e quando esteve ativo pela última vez. Não o que você escreveu: suas notas, seu caderno e suas mensagens ficam fora dessa visão.',
  },
  a3b: { en: 'Your notes and your study notebook.', es: 'Tus notas y tu cuaderno de estudio.', pt: 'Suas notas e seu caderno de estudo.' },
  a3: {
    en: 'Private to you: no facilitator or group can see them, and no page in the app shows them to anyone else. They’re stored on our server as ordinary text, not encrypted, so the person who runs the database (Irwin) could technically open them. He doesn’t, and we never share them.',
    es: 'Son privados: ningún facilitador ni grupo puede verlos, y ninguna página de la aplicación se los muestra a nadie más. Se guardan en nuestro servidor como texto normal, sin cifrar, así que la persona que administra la base de datos (Irwin) técnicamente podría abrirlos. No lo hace, y nunca los compartimos.',
    pt: 'São privados: nenhum facilitador ou grupo pode vê-los, e nenhuma página do aplicativo os mostra para mais ninguém. Ficam no nosso servidor como texto comum, sem criptografia, então a pessoa que cuida do banco de dados (o Irwin) tecnicamente poderia abri-los. Ele não faz isso, e nunca os compartilhamos.',
  },
  a6b: { en: 'The days you check in on a practice', es: 'Los días que registras una práctica', pt: 'Os dias em que você registra uma prática' },
  a6: { en: ', to show your week. No facilitator or group sees them.', es: ', para mostrarte tu semana. Ningún facilitador ni grupo los ve.', pt: ', para mostrar sua semana. Nenhum facilitador ou grupo vê.' },
  a7b: { en: 'Where you left off', es: 'Dónde te quedaste', pt: 'Onde você parou' },
  a7: {
    en: ': the last lesson and Library article you opened, so your page can say “pick up here.” The admin sees only when, as your last activity, never which one.',
    es: ': la última lección y el último artículo de la biblioteca que abriste, para que tu página te diga «sigue aquí». El administrador solo ve cuándo, como tu última actividad, nunca cuál.',
    pt: ': a última lição e o último artigo da biblioteca que você abriu, para sua página dizer “continue daqui”. O administrador só vê quando, como sua última atividade, nunca qual.',
  },
  a4b: { en: 'Where you are with following Jesus', es: 'Dónde estás en cuanto a seguir a Jesús', pt: 'Onde você está em relação a seguir Jesus' },
  a4: {
    en: ', only if you choose to say. It’s for you, not a scoreboard. Choosing “I’d rather not say” deletes it. The site’s admin can see your answer, to care for you and follow up if you want that; facilitators and groups never see it.',
    es: ', solo si decides decirlo. Es para ti, no es un marcador. Elegir «Prefiero no decirlo» la borra. El administrador del sitio puede ver tu respuesta, para cuidarte y darte seguimiento si lo quieres; los facilitadores y los grupos nunca la ven.',
    pt: ', só se você quiser dizer. É para você, não um placar. Escolher “Prefiro não dizer” apaga a resposta. O administrador do site pode ver sua resposta, para cuidar de você e acompanhar se você quiser; facilitadores e grupos nunca veem.',
  },
  a8b: { en: 'Each place you’re signed in.', es: 'Cada lugar donde tienes la sesión abierta.', pt: 'Cada lugar em que você está conectado.' },
  a8: {
    en: 'A random sign-in key, kept only in scrambled form, and the browser name your device reports, so sign-ins can be told apart. A sign-in lasts 60 days, then you sign in again. Before you connect or disconnect Google, or delete your account, we ask again who you are, unless you signed in within the last ten minutes. Signing out ends it at once, and expired ones are deleted automatically.',
    es: 'Una clave de entrada al azar, guardada solo en forma cifrada, y el nombre del navegador que reporta tu dispositivo, para distinguir una entrada de otra. Una sesión dura 60 días; después vuelves a entrar. Antes de conectar o desconectar Google, o de borrar tu cuenta, te pedimos de nuevo que confirmes que eres tú, a menos que hayas entrado en los últimos diez minutos. Cerrar sesión la termina de inmediato, y las vencidas se borran solas.',
    pt: 'Uma chave de acesso aleatória, guardada só em forma cifrada, e o nome do navegador que seu aparelho informa, para diferenciar um acesso de outro. Um acesso dura 60 dias; depois você entra de novo. Antes de conectar ou desconectar o Google, ou de excluir sua conta, pedimos de novo que você confirme que é você, a menos que tenha entrado nos últimos dez minutos. Sair encerra na hora, e os vencidos são apagados automaticamente.',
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
  a10b: { en: 'A record of sign-ins and of what admins do.', es: 'Un registro de las entradas y de lo que hacen los administradores.', pt: 'Um registro dos acessos e do que os administradores fazem.' },
  a10: {
    en: 'It notes when you sign in, when a sign-in to your account is refused, when you reset your password, connect or disconnect Google or delete your account, and when an admin changes your role, makes you a reset link or opens your progress page. It also notes when an admin opens the Talk messages, and when an admin’s second sign-in step is passed, refused or changed. It’s there so we can spot someone getting in who shouldn’t, and so admins answer for what they open. Each line holds account numbers, what happened and when: never your name, your email, your internet address or anything you wrote. Only admins can read it, nothing on the site can change it, and each line is deleted after we’ve kept it for one year. If you delete your account, its lines stay for the rest of that year with only the number, which no longer leads to you. When an admin looks up your progress through Claude instead of on the page, that goes in Claude’s own log instead: who asked, what kind of lookup and when, kept for 30 days.',
    es: 'Anota cuándo entras, cuándo se niega una entrada a tu cuenta, cuándo restableces tu contraseña, conectas o desconectas Google o borras tu cuenta, y cuándo un administrador cambia tu rol, te crea un enlace para restablecerla o abre tu página de progreso. También anota cuándo un administrador abre los mensajes de Habla con alguien, y cuándo se pasa, se niega o se cambia el segundo paso de un administrador para entrar. Sirve para darnos cuenta si entra alguien que no debe, y para que los administradores respondan por lo que abren. Cada línea tiene números de cuenta, qué pasó y cuándo: nunca tu nombre, tu correo, tu dirección de internet ni nada que hayas escrito. Solo los administradores pueden leerlo, nada en el sitio puede cambiarlo, y cada línea se guarda durante un año y luego se borra. Si borras tu cuenta, sus líneas se quedan lo que falte de ese año solo con el número, que ya no lleva a ti. Cuando un administrador consulta tu progreso con Claude y no en la página, eso queda en el registro de Claude: quién preguntó, qué tipo de consulta y cuándo, durante 30 días.',
    pt: 'Ele anota quando você entra, quando um acesso à sua conta é recusado, quando você redefine sua senha, conecta ou desconecta o Google ou exclui sua conta, e quando um administrador muda seu papel, cria um link de redefinição para você ou abre sua página de progresso. Também anota quando um administrador abre as mensagens do Fale com alguém, e quando a segunda etapa de um administrador para entrar é concluída, recusada ou alterada. Serve para percebermos se alguém entrar sem dever, e para que os administradores respondam pelo que abrem. Cada linha tem números de conta, o que aconteceu e quando: nunca seu nome, seu e-mail, seu endereço de internet nem nada que você escreveu. Só os administradores podem ler, nada no site pode mudá-lo, e cada linha fica guardada por um ano e depois é apagada. Se você excluir sua conta, as linhas dela ficam pelo resto desse ano só com o número, que não leva mais a você. Quando um administrador consulta seu progresso com o Claude, e não na página, isso fica no registro do próprio Claude: quem perguntou, que tipo de consulta e quando, por 30 dias.',
  },
  a11b: { en: 'If you’re an admin with the second sign-in step on:', es: 'Si eres administrador y tienes activado el segundo paso para entrar:', pt: 'Se você é administrador e ativou a segunda etapa para entrar:' },
  a11: {
    en: 'we keep the key your authenticator app shares with us, encrypted, and your ten recovery codes, only in scrambled form. We also count wrong codes, to stop someone guessing, and clear the count within three days. Turning the step off, no longer being an admin, or deleting your account deletes all of it.',
    es: 'guardamos la clave que tu aplicación de autenticación comparte con nosotros, cifrada, y tus diez códigos de recuperación, solo en forma cifrada. También contamos los códigos equivocados, para frenar a quien intente adivinar, y borramos la cuenta de intentos en un plazo de tres días. Desactivar el paso, dejar de ser administrador o borrar tu cuenta borra todo eso.',
    pt: 'guardamos a chave que seu aplicativo autenticador compartilha conosco, criptografada, e seus dez códigos de recuperação, só em forma cifrada. Também contamos os códigos errados, para frear quem tente adivinhar, e apagamos essa contagem em até três dias. Desativar a etapa, deixar de ser administrador ou excluir sua conta apaga tudo isso.',
  },
  group: { en: 'If you join a group', es: 'Si te unes a un grupo', pt: 'Se você entrar em um grupo' },
  groupP: GROUP_PRIVACY,
  groupStudyP: {
    en: 'In a group working through On Its Own Terms, it’s which lessons you’ve marked done instead, and never your notebook.',
    es: 'En un grupo que hace En sus propios términos, en lugar de sesiones son las lecciones que marcaste como hechas, y nunca tu cuaderno.',
    pt: 'Num grupo que faz Nos termos dela, em vez de sessões são as lições que você marcou como feitas, e nunca o seu caderno.',
  },
  forum: { en: 'If you post in a group’s forum', es: 'Si publicas en el foro de un grupo', pt: 'Se você publicar no fórum de um grupo' },
  forumP: {
    en: 'Each group has its own forum. Everyone in that group, its leaders and co-leaders, and Encounter’s admins can read what you post, with your name beside it. People who join the group later can read what was posted before they came. Some groups are open, and people can join those without being given a code. Nobody else can open it or find it: it isn’t in search, and Claude can’t read it. We keep what you write, the session or lesson it’s about if you choose one, and when you posted or changed it. We also keep the last post you’ve seen in each conversation, so we can show you what’s new. We never email you about posts.',
    es: 'Cada grupo tiene su propio foro. Todos en ese grupo, quienes lo dirigen, sus colíderes y los administradores de Encounter pueden leer lo que publicas, con tu nombre al lado. Quienes se unan después pueden leer lo que se publicó antes de que llegaran. Algunos grupos están abiertos, y la gente puede unirse a esos sin que le den un código. Nadie más puede abrirlo ni encontrarlo: no aparece en la búsqueda, y Claude no puede leerlo. Guardamos lo que escribes, la sesión o lección de la que se trata si eliges una, y cuándo lo publicaste o cambiaste. También guardamos la última publicación que viste en cada conversación, para mostrarte lo nuevo. Nunca te mandamos correos sobre las publicaciones.',
    pt: 'Cada grupo tem seu próprio fórum. Todos naquele grupo, quem o conduz, seus colíderes e os administradores do Encounter podem ler o que você publica, com seu nome ao lado. Quem entrar no grupo depois pode ler o que foi publicado antes. Alguns grupos são abertos, e as pessoas podem entrar neles sem receber um código. Ninguém mais pode abrir nem encontrar: ele não aparece na busca, e o Claude não pode ler. Guardamos o que você escreve, a sessão ou lição de que se trata, se você escolher uma, e quando você publicou ou alterou. Também guardamos a última publicação que você viu em cada conversa, para mostrar o que é novo. Nunca enviamos e-mails sobre as publicações.',
  },
  forumLeaveP: {
    en: 'You can delete your own posts at any time. You can change them while you’re in the group, unless the group has closed or an admin has hidden the post. If you leave a group, or a leader takes you out of it, you can’t open its forum any more, but your posts stay there with your name until you delete them. You can delete them all as you leave, or later from your page. Deleting your account deletes them, and deleting a group deletes its forum.',
    es: 'Puedes borrar tus propias publicaciones cuando quieras. Puedes cambiarlas mientras estés en el grupo, salvo que el grupo se haya cerrado o un administrador haya ocultado la publicación. Si sales de un grupo, o quien lo dirige te saca, ya no puedes abrir su foro, pero tus publicaciones se quedan ahí con tu nombre hasta que las borres. Puedes borrarlas todas al salir, o después desde tu página. Si borras tu cuenta se borran, y si se borra un grupo se borra su foro.',
    pt: 'Você pode apagar suas próprias publicações quando quiser. Pode alterá-las enquanto estiver no grupo, a menos que o grupo tenha sido encerrado ou um administrador tenha ocultado a publicação. Se você sair de um grupo, ou quem o conduz remover você, não poderá mais abrir o fórum, mas suas publicações ficam lá com seu nome até você apagá-las. Você pode apagar todas ao sair, ou depois pela sua página. Se você excluir sua conta, elas são apagadas, e se um grupo for excluído, o fórum também é.',
  },
  forumReportP: {
    en: 'If you report a post, the admins see your name, your reason and your note. We don’t tell your group, its leaders or the person who wrote it. The admins get an email saying only that something was reported, with no names and nothing anyone wrote. Your report stays until you delete your account or the group is deleted, even if the post is gone. An admin can hide a post from the group and its leaders, and still read it; we keep who hid it, when and why, until the post is deleted.',
    es: 'Si reportas una publicación, los administradores ven tu nombre, tu motivo y tu nota. No se lo decimos a tu grupo, ni a quienes lo dirigen, ni a quien la escribió. Los administradores reciben un correo que solo dice que algo se reportó, sin nombres y sin nada de lo que alguien escribió. Tu reporte se queda hasta que borres tu cuenta o se borre el grupo, aunque la publicación ya no esté. Un administrador puede ocultar una publicación al grupo y a quienes lo dirigen, y aun así leerla; guardamos quién la ocultó, cuándo y por qué, hasta que la publicación se borre.',
    pt: 'Se você denunciar uma publicação, os administradores veem seu nome, seu motivo e sua nota. Não contamos ao seu grupo, a quem o conduz nem a quem escreveu. Os administradores recebem um e-mail que diz apenas que algo foi denunciado, sem nomes e sem nada do que alguém escreveu. Sua denúncia fica até você excluir sua conta ou o grupo ser excluído, mesmo que a publicação não exista mais. Um administrador pode ocultar uma publicação do grupo e de quem o conduz, e ainda assim ler; guardamos quem ocultou, quando e por quê, até a publicação ser apagada.',
  },
  message: { en: 'If you send a message', es: 'Si envías un mensaje', pt: 'Se você enviar uma mensagem' },
  messageP: {
    en: 'We keep your name, how to reach you, and what you wrote, so Irwin can reply to you himself. Only Irwin can read messages; group leaders and facilitators can’t. When a message arrives he gets an email saying only its topic and language, never your name or what you wrote.',
    es: 'Guardamos tu nombre, cómo contactarte y lo que escribiste, para que Irwin pueda responderte él mismo. Solo Irwin puede leer los mensajes; los líderes de grupo y los facilitadores no. Cuando llega un mensaje, él recibe un correo que dice solo el tema y el idioma, nunca tu nombre ni lo que escribiste.',
    pt: 'Guardamos seu nome, como falar com você e o que você escreveu, para que o Irwin possa responder pessoalmente. Só o Irwin pode ler as mensagens; líderes de grupo e facilitadores não. Quando chega uma mensagem, ele recebe um e-mail dizendo só o tema e o idioma, nunca seu nome nem o que você escreveu.',
  },
  suggest: { en: 'If you suggest an edit', es: 'Si sugieres una corrección', pt: 'Se você sugerir uma correção' },
  suggestP: {
    en: 'We keep what you wrote, the page it was about and your account’s name, so a person can check it. Only Encounter’s admins can see suggestions. They aren’t published or emailed anywhere, and deleting your account deletes them.',
    es: 'Guardamos lo que escribiste, la página a la que se refiere y el nombre de tu cuenta, para que una persona lo revise. Solo los administradores de Encounter pueden ver las sugerencias. No se publican ni se envían por correo, y al borrar tu cuenta se borran.',
    pt: 'Guardamos o que você escreveu, a página a que se refere e o nome da sua conta, para que uma pessoa possa conferir. Só os administradores do Encounter podem ver as sugestões. Elas não são publicadas nem enviadas por e-mail, e excluir sua conta as exclui.',
  },
  safety: { en: 'If someone tells us about harm', es: 'Si alguien nos cuenta de un daño', pt: 'Se alguém nos contar sobre um dano' },
  safetyP: {
    en: 'What you share stays private, with one exception: if someone is in danger, or the law requires it, we can’t keep it to ourselves. Who can read what, and what we do, is set out on',
    es: 'Lo que compartes se queda en privado, con una excepción: si alguien está en peligro, o la ley lo exige, no podemos guardárnoslo. Quién puede leer qué, y lo que hacemos, está explicado en',
    pt: 'O que você compartilha fica em sigilo, com uma exceção: se alguém está em perigo, ou a lei exige, não podemos guardar só para nós. Quem pode ler o quê, e o que fazemos, está explicado em',
  },
  cookies: { en: 'Cookies', es: 'Cookies', pt: 'Cookies' },
  cookiesP: {
    en: 'One to keep you signed in, one to remember your language. If you sign in with Google, one more lasts ten minutes, only to make sure the sign-in that comes back is the one you started. When an admin connects Claude, one holds that request for 15 minutes.',
    es: 'Una para mantener tu sesión abierta y otra para recordar tu idioma. Si entras con Google, otra dura diez minutos, solo para asegurar que la entrada que regresa es la que tú empezaste. Cuando un administrador conecta Claude, otra guarda esa solicitud 15 minutos.',
    pt: 'Um para manter você conectado e outro para lembrar seu idioma. Se você entrar com o Google, mais um dura dez minutos, só para garantir que a entrada que volta é a que você começou. Quando um administrador conecta o Claude, outro guarda esse pedido por 15 minutos.',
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
  procCloudflareB: { en: 'Cloudflare', es: 'Cloudflare', pt: 'Cloudflare' },
  procCloudflare: {
    en: 'stores the lesson videos and sends one to you when you press play. Nothing is asked of Cloudflare until then. When you play a video, Cloudflare learns your internet address, which video you asked for and that you came from Encounter, as any web host would. We send it nothing about your account.',
    es: 'guarda los videos de las lecciones y te envía uno cuando presionas reproducir. Hasta entonces no se le pide nada a Cloudflare. Cuando reproduces un video, Cloudflare conoce tu dirección de internet, qué video pediste y que llegaste desde Encounter, como lo haría cualquier servidor web. No le enviamos nada sobre tu cuenta.',
    pt: 'guarda os vídeos das lições e envia um a você quando você aperta o play. Até lá, nada é pedido à Cloudflare. Quando você reproduz um vídeo, a Cloudflare fica sabendo seu endereço de internet, qual vídeo você pediu e que você veio do Encounter, como qualquer servidor web ficaria. Não enviamos a ela nada sobre a sua conta.',
  },
  procClaudeB: { en: 'Anthropic', es: 'Anthropic', pt: 'Anthropic' },
  procClaude: {
    en: 'makes Claude, an AI assistant Encounter’s admins can use to help run the site. What an admin looks up with it is sent to Anthropic. That can include your name and email, when you joined and when you were last active, what you’ve marked done and when, your groups (their attendance, and when and where they meet), and edits you’ve suggested. If you’ve sent us a message, it can also include the topic you chose, its language, its date and whether we’ve replied, but never your name, your contact or your words from it. If your topic was that you want to follow Jesus, or that you just want to talk, Claude sees only “other.” An admin’s Claude never gets your notes, notebook, practice days or your answer about following Jesus. The one exception is an admin’s own notes, notebook and practice days, which they can use with their own Claude. We keep a record of what Claude changed, so it can be undone, for 30 days.',
    es: 'hace Claude, un asistente de inteligencia artificial que los administradores de Encounter pueden usar para ayudarse a llevar el sitio. Lo que un administrador consulta con él se envía a Anthropic. Eso puede incluir tu nombre y correo, cuándo te uniste y cuándo estuviste activo por última vez, lo que marcaste como hecho y cuándo, tus grupos (su asistencia, y cuándo y dónde se reúnen), y las correcciones que sugeriste. Si nos enviaste un mensaje, también puede incluir el tema que elegiste, su idioma, su fecha y si ya respondimos, pero nunca tu nombre, tu contacto ni tus palabras de ese mensaje. Si tu tema fue que quieres seguir a Jesús, o que solo quieres platicar, Claude solo ve «otro». El Claude de un administrador nunca recibe tus notas, tu cuaderno, tus días de práctica ni tu respuesta sobre seguir a Jesús. La única excepción son las notas, el cuaderno y los días de práctica del propio administrador, que puede usar con su propio Claude. Guardamos un registro de lo que Claude cambió, para poder deshacerlo, durante 30 días.',
    pt: 'faz o Claude, um assistente de inteligência artificial que os administradores do Encounter podem usar para ajudar a cuidar do site. O que um administrador consulta com ele é enviado à Anthropic. Isso pode incluir seu nome e e-mail, quando você entrou e quando esteve ativo pela última vez, o que você marcou como feito e quando, seus grupos (a presença neles, e quando e onde se reúnem), e as correções que você sugeriu. Se você nos enviou uma mensagem, também pode incluir o tema que você escolheu, o idioma, a data e se já respondemos, mas nunca seu nome, seu contato nem suas palavras nessa mensagem. Se o seu tema foi que você quer seguir Jesus, ou que só quer conversar, o Claude vê apenas “outro”. O Claude de um administrador nunca recebe suas notas, seu caderno, seus dias de prática nem sua resposta sobre seguir Jesus. A única exceção são as notas, o caderno e os dias de prática do próprio administrador, que pode usá-los com o próprio Claude. Guardamos um registro do que o Claude mudou, para poder desfazer, por 30 dias.',
  },
  procBackupB: { en: 'Backups', es: 'Copias de seguridad', pt: 'Cópias de segurança' },
  procBackup: {
    en: 'We keep encrypted backup copies for up to about two months, in case something breaks. Something you delete can stay in those until they expire.',
    es: 'Guardamos copias de seguridad cifradas hasta por unos dos meses, por si algo falla. Lo que borres puede seguir en ellas hasta que venzan.',
    pt: 'Guardamos cópias de segurança criptografadas por até cerca de dois meses, caso algo dê errado. O que você apagar pode continuar nelas até que expirem.',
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
    en: 'Sign-ins: 60 days. Password reset records: deleted after 7 days. The record of sign-ins and of what admins do: one year.',
    es: 'Sesiones: 60 días. Registros de restablecimiento de contraseña: se borran después de 7 días. El registro de las entradas y de lo que hacen los administradores: un año.',
    pt: 'Acessos: 60 dias. Registros de redefinição de senha: apagados depois de 7 dias. O registro dos acessos e do que os administradores fazem: um ano.',
  },
  k3: {
    en: 'To slow down password guessing, the server counts failed sign-ins by network address and email for up to an hour, in memory only. It counts how many forum posts and reports an account makes the same way. Those addresses and emails are never written down.',
    es: 'Para frenar a quien intente adivinar contraseñas, el servidor cuenta las entradas fallidas por dirección de red y correo hasta por una hora, solo en memoria. De la misma forma cuenta cuántas publicaciones y reportes hace una cuenta en los foros. Esas direcciones y correos nunca se guardan.',
    pt: 'Para frear quem tenta adivinhar senhas, o servidor conta os acessos que falharam por endereço de rede e e-mail por até uma hora, só na memória. Da mesma forma conta quantas publicações e denúncias uma conta faz nos fóruns. Esses endereços e e-mails nunca são gravados.',
  },
  k4: {
    en: 'Anything you delete is gone from our database at once. We keep encrypted backup copies for up to about two months, in case something breaks. Something you delete can stay in those until they expire.',
    es: 'Lo que borres desaparece de nuestra base de datos de inmediato. Guardamos copias de seguridad cifradas hasta por unos dos meses, por si algo falla. Lo que borres puede seguir en ellas hasta que venzan.',
    pt: 'O que você apagar some do nosso banco de dados na hora. Guardamos cópias de segurança criptografadas por até cerca de dois meses, caso algo dê errado. O que você apagar pode continuar nelas até que expirem.',
  },
  k5: {
    en: 'When something breaks, Irwin gets an email naming the page and the error. Never your details, and never anything you wrote.',
    es: 'Cuando algo falla, Irwin recibe un correo con la página y el error. Nunca tus datos, y nunca nada de lo que escribiste.',
    pt: 'Quando algo quebra, o Irwin recebe um e-mail com a página e o erro. Nunca seus dados, e nunca nada do que você escreveu.',
  },
  deleting: { en: 'Deleting everything', es: 'Borrar todo', pt: 'Apagar tudo' },
  del1: { en: 'You can delete your account from', es: 'Puedes borrar tu cuenta desde', pt: 'Você pode excluir sua conta pela' },
  yourPage: { en: 'your page', es: 'tu página', pt: 'sua página' },
  del2: {
    en: 'at any time. That removes your account, progress, notes, study notebook, practice days, where you left off, your answer, your group memberships, and your forum posts and reports at once. Messages you sent are kept so the conversation can be closed properly, but they’re no longer linked to an account; ask and we’ll remove them too. The record of sign-ins keeps your old account number, and nothing else about you, until its year is up. If you can’t confirm it’s you any more, write to us below and we’ll help you delete it.',
    es: 'cuando quieras. Eso elimina de una vez tu cuenta, tu avance, tus notas, tu cuaderno de estudio, tus días de práctica, dónde te quedaste, tu respuesta, tus grupos, y tus publicaciones y reportes en los foros. Los mensajes que enviaste se conservan para poder cerrar bien la conversación, pero ya no quedan ligados a ninguna cuenta; pídelo y también los borramos. El registro de las entradas conserva tu antiguo número de cuenta, y nada más sobre ti, hasta que se cumpla su año. Si ya no puedes confirmar que eres tú, escríbenos aquí abajo y te ayudamos a borrarla.',
    pt: 'quando quiser. Isso remove de uma vez sua conta, seu progresso, suas notas, seu caderno de estudo, seus dias de prática, onde você parou, sua resposta, seus grupos, e suas publicações e denúncias nos fóruns. As mensagens que você enviou ficam guardadas para encerrar bem a conversa, mas deixam de estar ligadas a uma conta; peça e também as apagamos. O registro dos acessos guarda seu antigo número de conta, e nada mais sobre você, até completar o ano. Se você não consegue mais confirmar que é você, escreva para nós aqui embaixo e ajudamos a excluí-la.',
  },
  ask1: { en: 'Questions about your data, or want a message removed?', es: '¿Preguntas sobre tus datos, o quieres que borremos un mensaje?', pt: 'Dúvidas sobre seus dados, ou quer que apaguemos uma mensagem?' },
  ask2: { en: 'Tell us here', es: 'Dínoslo aquí', pt: 'Fale com a gente aqui' },
} satisfies Record<string, L>;

const GLANCE = ['g1', 'g2', 'g3', 'g4', 'g6', 'g5', 'g7'] as const;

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
          <p data-privacy-counting>{c('countingP')}</p>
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
            <li data-privacy-activity><strong>{c('a10b')}</strong> {c('a10')}</li>
            <li><strong>{c('a11b')}</strong> {c('a11')}</li>
          </ul>
          <h2>{c('group')}</h2>
          <p>{c('groupP')} {c('groupStudyP')}</p>
          <h2>{c('forum')}</h2>
          <p data-privacy-forum>{c('forumP')}</p>
          <p>{c('forumLeaveP')}</p>
          <p>{c('forumReportP')}</p>
          <h2>{c('message')}</h2>
          <p>{c('messageP')}</p>
          <h2>{c('suggest')}</h2>
          <p>{c('suggestP')}</p>
          <h2>{c('safety')}</h2>
          <p>
            {c('safetyP')} <Link href={lhref(lang, SAFEGUARDING_PATH)}>{pick(SAFE_LINK, lang)}</Link>.
          </p>
          <h2>{c('cookies')}</h2>
          <p>{c('cookiesP')}</p>
          <p>{c('browserP')}</p>
          <h2>{c('processors')}</h2>
          <ul>
            <li><strong>{c('procRailwayB')}</strong> {c('procRailway')}</li>
            <li><strong>{c('procGoogleB')}</strong> {c('procGoogle')}</li>
            <li data-privacy-films><strong>{c('procCloudflareB')}</strong> {c('procCloudflare')}</li>
            <li data-privacy-claude><strong>{c('procClaudeB')}</strong> {c('procClaude')}</li>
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
            {c('del1')} <Link href={lhref(lang, '/account')}>{c('yourPage')}</Link> {c('del2')}
          </p>
          <p>
            {c('ask1')} <Link href={lhref(lang, '/talk')}>{c('ask2')}</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
