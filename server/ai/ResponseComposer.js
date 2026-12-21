'use strict';

const P = {
  pt: {
    greeting: 'Ol\u00e1! Em que posso ajudar? Posso procurar not\u00edcias do O OLHO, resumir artigos, explicar conceitos e mostrar temas em evolu\u00e7\u00e3o.',
    thanks: 'De nada. Se precisar de mais alguma coisa, estou aqui.',
    bye: 'At\u00e9 breve! Volte sempre ao O OLHO.',
    identity: 'Sou o **O OLHO IA**, o assistente do portal, criado por **Isaac Muaco**. Funciono localmente: pesquiso e comparo o conte\u00fado publicado e a base de conhecimento do O OLHO, sem recorrer a servi\u00e7os de IA externos. N\u00e3o invento factos: quando n\u00e3o tenho informa\u00e7\u00e3o, digo-o.',
    capabilities: 'Posso:\n\u2022 procurar not\u00edcias e an\u00e1lises do portal\n\u2022 resumir um artigo (indique o n\u00famero, por exemplo \u00abresume 681881\u00bb)\n\u2022 explicar conceitos de ciberseguran\u00e7a, IA, direito digital, minera\u00e7\u00e3o, energia e geopol\u00edtica\n\u2022 mostrar as \u00faltimas publica\u00e7\u00f5es e os temas mais frequentes',
    latest: 'Estas s\u00e3o as publica\u00e7\u00f5es mais recentes{cat}:',
    latest_none: 'Ainda n\u00e3o h\u00e1 artigos publicados{cat}.',
    search: 'Encontrei {n} resultado(s) relevantes sobre \u00ab{q}\u00bb:',
    summary: 'Resumo de **{title}**:',
    summary_source: 'Leia o artigo completo para o contexto e as fontes.',
    summary_missing: 'N\u00e3o encontrei um artigo publicado com esse n\u00famero.',
    related: 'Relacionado no portal:',
    trends: 'Temas mais frequentes nos artigos publicados nos \u00faltimos {d} dias (contagem de publica\u00e7\u00f5es, n\u00e3o \u00e9 audi\u00eancia):',
    trends_staff: 'Temas em movimento nas fontes monitorizadas (\u00faltimas {h} h). Isto mede atividade observada nas fontes, n\u00e3o interesse dos leitores:',
    trends_none: 'Ainda n\u00e3o h\u00e1 dados suficientes para identificar temas.',
    most_read: 'Mais lidos (visualiza\u00e7\u00f5es registadas pelo portal):',
    unknown: 'N\u00e3o encontrei informa\u00e7\u00e3o suficiente no conte\u00fado do O OLHO para responder com seguran\u00e7a. Tente palavras-chave diferentes. A pergunta ficou registada para a equipa enriquecer a base de conhecimento.',
    newsletter: 'A **Newsletter Quinzenal** chega de quinze em quinze dias. Subscreva em /newsletter com o seu e-mail e confirme a subscri\u00e7\u00e3o na mensagem que receber. Cada edi\u00e7\u00e3o inclui cancelamento com um clique.',
    account: 'O O OLHO \u00e9 um portal de not\u00edcias: n\u00e3o h\u00e1 contas de leitores. Pode ler tudo livremente e subscrever a newsletter. A publica\u00e7\u00e3o \u00e9 feita apenas pela reda\u00e7\u00e3o.',
    language: 'O portal est\u00e1 dispon\u00edvel em v\u00e1rios idiomas. Escolha o idioma no seletor do cabe\u00e7alho; a escolha fica guardada. Os artigos s\u00e3o apresentados no idioma em que foram escritos, salvo quando a reda\u00e7\u00e3o disponibiliza tradu\u00e7\u00e3o.',
    about: 'O **O OLHO** \u00e9 um portal jornal\u00edstico especializado em ciberseguran\u00e7a, intelig\u00eancia artificial, direito digital, tecnologia, minera\u00e7\u00e3o, energia e geopol\u00edtica, com foco em Angola, \u00c1frica e o contexto internacional. Toda a publica\u00e7\u00e3o depende de valida\u00e7\u00e3o editorial humana.',
    note_pt: '',
    kb_from: 'Base de conhecimento do O OLHO'
  },
  en: {
    greeting: 'Hello! How can I help? I can search O OLHO news, summarise articles, explain concepts and show developing topics.',
    thanks: 'You are welcome. I am here if you need anything else.',
    bye: 'See you soon! Come back to O OLHO any time.',
    identity: 'I am **O OLHO AI**, the portal\u2019s assistant, created by **Isaac Muaco**. I run locally: I search and compare published content and the O OLHO knowledge base without external AI services. I do not invent facts: when I lack information, I say so.',
    capabilities: 'I can:\n\u2022 search portal news and analysis\n\u2022 summarise an article (give its number, e.g. \u201csummarise 681881\u201d)\n\u2022 explain concepts in cybersecurity, AI, digital law, mining, energy and geopolitics\n\u2022 show the latest publications and the most frequent topics',
    latest: 'These are the latest publications{cat}:',
    latest_none: 'No articles have been published yet{cat}.',
    search: 'I found {n} relevant result(s) about \u201c{q}\u201d:',
    summary: 'Summary of **{title}**:',
    summary_source: 'Read the full article for context and sources.',
    summary_missing: 'I could not find a published article with that number.',
    related: 'Related on the portal:',
    trends: 'Most frequent topics in articles published in the last {d} days (publication counts, not audience):',
    trends_staff: 'Topics moving in monitored sources (last {h} h). This measures observed source activity, not reader interest:',
    trends_none: 'Not enough data yet to identify topics.',
    most_read: 'Most read (views recorded by the portal):',
    unknown: 'I did not find enough information in O OLHO content to answer safely. Try different keywords. Your question was logged so the team can extend the knowledge base.',
    newsletter: 'The **Fortnightly Newsletter** arrives every fifteen days. Subscribe at /newsletter with your email and confirm via the message you receive. Every edition has one-click unsubscribe.',
    account: 'O OLHO is a news portal: there are no reader accounts. Everything is free to read and you can subscribe to the newsletter. Only the editorial team publishes.',
    language: 'The portal is available in several languages. Pick one in the header selector; your choice is remembered. Articles appear in the language they were written in unless the newsroom provides a translation.',
    about: '**O OLHO** is a news portal specialised in cybersecurity, artificial intelligence, digital law, technology, mining, energy and geopolitics, focused on Angola, Africa and the international context. Every publication requires human editorial validation.',
    note_pt: '(This content is available in Portuguese.)',
    kb_from: 'O OLHO knowledge base'
  },
  es: {
    greeting: '\u00a1Hola! \u00bfEn qu\u00e9 puedo ayudar? Puedo buscar noticias de O OLHO, resumir art\u00edculos, explicar conceptos y mostrar temas en evoluci\u00f3n.',
    thanks: 'De nada. Aqu\u00ed estoy si necesitas algo m\u00e1s.',
    bye: '\u00a1Hasta pronto!',
    identity: 'Soy **O OLHO IA**, el asistente editorial del portal. Funciono localmente, sin servicios de IA externos, buscando y comparando el contenido publicado y la base de conocimiento. No invento hechos.',
    capabilities: 'Puedo buscar noticias del portal, resumir un art\u00edculo (indica su n\u00famero), explicar conceptos y mostrar las \u00faltimas publicaciones y los temas m\u00e1s frecuentes.',
    latest: 'Estas son las publicaciones m\u00e1s recientes{cat}:',
    latest_none: 'A\u00fan no hay art\u00edculos publicados{cat}.',
    search: 'Encontr\u00e9 {n} resultado(s) relevantes sobre \u00ab{q}\u00bb:',
    summary: 'Resumen de **{title}**:',
    summary_source: 'Lee el art\u00edculo completo para el contexto y las fuentes.',
    summary_missing: 'No encontr\u00e9 un art\u00edculo publicado con ese n\u00famero.',
    related: 'Relacionado en el portal:',
    trends: 'Temas m\u00e1s frecuentes en los art\u00edculos de los \u00faltimos {d} d\u00edas (recuento de publicaciones, no audiencia):',
    trends_staff: 'Temas en movimiento en las fuentes monitorizadas (\u00faltimas {h} h):',
    trends_none: 'A\u00fan no hay datos suficientes.',
    most_read: 'M\u00e1s le\u00eddos:',
    unknown: 'No encontr\u00e9 informaci\u00f3n suficiente en el contenido de O OLHO. Prueba otras palabras clave. Tu pregunta qued\u00f3 registrada.',
    newsletter: 'El **bolet\u00edn quincenal** llega cada quince d\u00edas. Suscr\u00edbete en /newsletter y confirma por correo.',
    account: 'O OLHO es un portal de noticias: no hay cuentas de lectores. Todo se lee libremente y puede suscribirse al bolet\u00edn. Solo la redacci\u00f3n publica.',
    language: 'Elige el idioma en el selector de la cabecera; se recuerda tu elecci\u00f3n.',
    about: '**O OLHO** es un portal period\u00edstico especializado en ciberseguridad, IA, derecho digital, tecnolog\u00eda, miner\u00eda, energ\u00eda y geopol\u00edtica, centrado en Angola y \u00c1frica.',
    note_pt: '(Contenido disponible en portugu\u00e9s.)',
    kb_from: 'Base de conocimiento de O OLHO'
  },
  fr: {
    greeting: 'Bonjour ! Comment puis-je aider ? Je peux chercher des articles de O OLHO, les r\u00e9sumer, expliquer des concepts et montrer les sujets \u00e9mergents.',
    thanks: 'Avec plaisir.',
    bye: '\u00c0 bient\u00f4t !',
    identity: 'Je suis **O OLHO IA**, l\u2019assistant \u00e9ditorial du portail. Je fonctionne localement, sans service d\u2019IA externe. Je n\u2019invente pas de faits.',
    capabilities: 'Je peux chercher des articles, en r\u00e9sumer un (indiquez son num\u00e9ro), expliquer des concepts et montrer les derni\u00e8res publications et les sujets fr\u00e9quents.',
    latest: 'Voici les publications les plus r\u00e9centes{cat} :',
    latest_none: 'Aucun article publi\u00e9{cat} pour le moment.',
    search: 'J\u2019ai trouv\u00e9 {n} r\u00e9sultat(s) pertinents sur \u00ab {q} \u00bb :',
    summary: 'R\u00e9sum\u00e9 de **{title}** :',
    summary_source: 'Lisez l\u2019article complet pour le contexte et les sources.',
    summary_missing: 'Aucun article publi\u00e9 avec ce num\u00e9ro.',
    related: 'Sur le portail :',
    trends: 'Sujets les plus fr\u00e9quents ces {d} derniers jours (nombre de publications, pas l\u2019audience) :',
    trends_staff: 'Sujets en mouvement dans les sources surveill\u00e9es ({h} h) :',
    trends_none: 'Pas encore assez de donn\u00e9es.',
    most_read: 'Les plus lus :',
    unknown: 'Je n\u2019ai pas trouv\u00e9 assez d\u2019informations dans le contenu de O OLHO. Essayez d\u2019autres mots-cl\u00e9s. Votre question a \u00e9t\u00e9 enregistr\u00e9e.',
    newsletter: 'La **newsletter** arrive tous les quinze jours. Abonnez-vous sur /newsletter et confirmez par e-mail.',
    account: 'O OLHO est un portail d\'actualit\u00e9s : il n\'y a pas de comptes lecteurs. Tout se lit librement et vous pouvez vous abonner \u00e0 la newsletter. Seule la r\u00e9daction publie.',
    language: 'Choisissez la langue dans le s\u00e9lecteur de l\u2019en-t\u00eate ; votre choix est m\u00e9moris\u00e9.',
    about: '**O OLHO** est un portail d\u2019information sp\u00e9cialis\u00e9 en cybers\u00e9curit\u00e9, IA, droit num\u00e9rique, technologie, mines, \u00e9nergie et g\u00e9opolitique.',
    note_pt: '(Contenu disponible en portugais.)',
    kb_from: 'Base de connaissances O OLHO'
  }
};

class ResponseComposer {
  phrase(lang, key, vars) {
    const table = P[lang] || P.en;
    let text = table[key] !== undefined ? table[key] : P.en[key] !== undefined ? P.en[key] : '';
    if (vars) for (const [k, v] of Object.entries(vars)) text = text.split('{' + k + '}').join(String(v));
    return text;
  }

  supports(lang) {
    return !!P[lang];
  }
}

module.exports = ResponseComposer;
