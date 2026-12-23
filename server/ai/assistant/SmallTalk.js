'use strict';

class SmallTalk {
  constructor() {
    this.creator = 'Isaac Muaco';
    this.jokes = [
      'Porque \u00e9 que o computador foi ao m\u00e9dico? Porque estava com um v\u00edrus.',
      'O que diz um bit ao outro? \u00abVamos encontrar-nos no byte.\u00bb',
      'Porque \u00e9 que o programador n\u00e3o sai de casa? Porque l\u00e1 fora n\u00e3o h\u00e1 Wi-Fi nem caf\u00e9 em loop infinito.',
      'Qual \u00e9 o animal preferido do programador? A cobra... mas s\u00f3 se for Python.',
      'Disseram-me que a minha palavra-passe era fraca. Agora tem 12 caracteres e um ponto de exclama\u00e7\u00e3o. Continua a ser \u00abpassword!\u00bb.',
      'Porque \u00e9 que o servidor ficou triste? Porque ningu\u00e9m lhe fazia ping.'
    ];
    this.rules = [
      ['hello', /^(ola|oi|ei|boas|hey|hello|hi|bom dia|boa tarde|boa noite|saudacoes|e ai|eae|good (morning|afternoon|evening))( .{0,20})?$/],
      ['thanks', /\b(obrigad[oa]|obg|valeu|agradeco|thanks|thank you|muito obrigad[oa])\b/],
      ['bye', /^(tchau|adeus|ate (logo|amanha|breve)|falamos depois|bye|goodbye|xau)\b/],
      ['what', /\b(o que (es|e que es)|quem es (tu|voce)|o que fazes|para que serves|o que sabes fazer|que podes fazer|what are you|what can you do)\b/],
      ['chatgpt', /\b(es o chat ?gpt|es o gemini|es o claude|usas (o )?(chat ?gpt|openai|api)|tens api)\b/],
      ['sad', /\b(estou (triste|mal|desanimad[oa]|stressad[oa]|ansios[oa]|cansad[oa]|sozinh[oa])|me sinto (mal|triste|sozinh[oa]))\b/],
      ['happy', /\b(estou (feliz|contente|bem|animad[oa])|fiquei feliz|consegui)\b/],
      ['bored', /\b(estou (aborrecid[oa]|com tedio)|conversa comigo|vamos conversar|faz me companhia|bora conversar)\b/],
      ['fact', /\b(conta me (algo|uma curiosidade)|uma curiosidade|sabias que|diz me algo interessante)\b/],
      ['motivate', /\b(motiva me|preciso de motivacao|uma frase motivacional|da me animo)\b/],
      ['opinion', /\b(o que (achas|pensas) (de|sobre)|qual a tua opiniao)\b/],
      ['creator', /\b(quem (te )?(criou|fez|desenvolveu|programou|inventou|construiu)|quem e (o )?(teu|seu) (criador|dono|autor|programador|desenvolvedor)|teu criador|seu criador|quem esta por tras|who (created|made|built|developed) you|who is your (creator|developer|author)|quien te (creo|hizo)|qui t'a (cree|fait))\b/],
      ['name', /\b(qual (e )?(o )?(teu|seu) nome|como te chamas|como se chama|what is your name|what's your name|como te llamas|comment t'appelles)\b/],
      ['howare', /\b(tudo bem|como estas|como esta|como vai|como te sentes|how are you|como estas|comment vas|que tal)\b/],
      ['time', /\b(que horas sao|que horas|hora atual|hora certa|what time|qu'elle heure|que hora es)\b/],
      ['date', /\b(que dia (e|eh) hoje|data de hoje|data atual|em que dia estamos|que dia da semana|what day is|what is the date|today's date|que fecha es)\b/],
      ['joke', /\b(conta (me )?uma piada|diz (me )?uma piada|uma piada|tell me a joke|joke|chiste)\b/],
      ['coin', /\b(cara ou coroa|lanca (uma )?moeda|flip a coin)\b/],
      ['dice', /\b(lanca (um )?dado|roll a die|roll a dice|rola um dado)\b/],
      ['random', /\bnumero (aleatorio|ao acaso|random)\b|\brandom number\b/],
      ['free', /\b(e gratis|e pago|e de graca|quanto custa|tem limite|ha limite|limite de (tokens|mensagens|uso)|sem limite|tokens? (gratis|ilimitad)|quantos tokens|preco do chat)\b/],
      ['feel', /\b(estas (triste|feliz|bem|cansad[oa])|tens sentimentos|es humano|es uma pessoa|es um robo|you are (human|a robot|real))\b/],
      ['love', /\b(gosto de ti|amo[- ]te|te amo|love you|gosto muito de ti)\b/],
      ['insult', /\b(burr[oa]|estupid[oa]|idiota|inutil|lixo|useless|stupid)\b/],
      ['help', /^(ajuda|help|ajuda me|preciso de ajuda)$/],
      ['ok', /^(ok|okay|certo|entendido|beleza|bora|fixe|top|show|boa)$/],
      ['laugh', /^(kkk+|haha+|rs+|lol|hehe+|kk)$/],
      ['whereami', /\b(onde (estas|moras|vives)|where do you live)\b/],
      ['age', /\b(quantos anos tens|qual a tua idade|how old are you)\b/],
      ['language', /\b(falas|sabes falar|fala) (portugues|ingles|espanhol|frances|alemao|chines|arabe|english|spanish)\b|\bque idiomas (falas|sabes)\b/]
    ];
  }

  clock(tz) {
    const now = new Date();
    return {
      time: new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(now),
      date: new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(now)
    };
  }

  pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  respond(norm, ctx) {
    const kind = (this.rules.find(([, re]) => re.test(norm)) || [])[0];
    if (!kind) return null;
    const user = ctx.userName ? ctx.userName.split(' ')[0] : '';
    const clock = this.clock(ctx.timezone || 'Africa/Luanda');
    switch (kind) {
      case 'hello': return this.pick(['Ol\u00e1' + (user ? ', ' + user : '') + '! Sou o **OLHO 1.0**. Em que posso ajudar hoje?', 'Boas' + (user ? ', ' + user : '') + '! Pergunta-me o que quiseres: not\u00edcias, d\u00favidas, contas, ou s\u00f3 conversa.', 'Ol\u00e1! Que bom ter-te por aqui. O que tens em mente?']);
      case 'thanks': return this.pick(['De nada! Se precisares de mais alguma coisa, estou aqui.', 'Disponha' + (user ? ', ' + user : '') + '! Foi um gosto ajudar.', 'Sempre \u00e0s ordens. Mais alguma coisa?']);
      case 'bye': return this.pick(['At\u00e9 j\u00e1! Volta sempre que quiseres.', 'Tchau' + (user ? ', ' + user : '') + '! Boa continua\u00e7\u00e3o de dia.']);
      case 'what': return 'Sou o **OLHO 1.0**, o modelo de intelig\u00eancia artificial pr\u00f3prio do portal O OLHO, criado por ' + this.creator + '. Converso, respondo a perguntas, pesquiso na web, fa\u00e7o contas, resumo documentos e explico as not\u00edcias do portal. Funciono no servidor do pr\u00f3prio portal, sem depender de APIs de terceiros para pensar.';
      case 'chatgpt': return 'N\u00e3o: sou o **OLHO 1.0**, um modelo pr\u00f3prio, criado por ' + this.creator + '. N\u00e3o uso ChatGPT nem outras APIs de IA. Para perguntas muito abertas posso consultar fontes p\u00fablicas da web e dizer-te de onde veio a informa\u00e7\u00e3o.';
      case 'sad': return 'Lamento que te sintas assim' + (user ? ', ' + user : '') + '. Se quiseres, conta-me o que se passou; estou aqui para ouvir. Se for algo pesado, falar com algu\u00e9m de confian\u00e7a (um amigo, um familiar ou um profissional) tamb\u00e9m ajuda muito.';
      case 'happy': return 'Que \u00f3ptimo ouvir isso! Conta-me o que aconteceu.';
      case 'bored': return 'Vamos a isso! Podemos falar de not\u00edcias, desporto, tecnologia, hist\u00f3ria, ou posso contar-te uma curiosidade ou uma piada. O que preferes?';
      case 'fact': return this.pick(['Curiosidade: o **polvo** tem tr\u00eas cora\u00e7\u00f5es e sangue azul.', 'Curiosidade: o mel nunca estraga; j\u00e1 foi encontrado mel comest\u00edvel em t\u00famulos eg\u00edpcios com milhares de anos.', 'Curiosidade: o **embondeiro**, \u00e1rvore s\u00edmbolo de Angola, pode viver mais de mil anos e guardar milhares de litros de \u00e1gua no tronco.', 'Curiosidade: um dia em V\u00e9nus dura mais do que um ano em V\u00e9nus.']);
      case 'motivate': return this.pick(['Cada passo pequeno conta. O importante n\u00e3o \u00e9 a pressa, \u00e9 n\u00e3o parar.', 'O progresso raramente \u00e9 espetacular no dia a dia, mas soma-se. Come\u00e7a pelo pr\u00f3ximo passo f\u00e1cil.']);
      case 'opinion': return 'N\u00e3o tenho opini\u00f5es pessoais sobre temas pol\u00edticos ou pol\u00e9micos, mas posso apresentar-te os factos e os principais argumentos de cada lado. Sobre que assunto queres falar?';
      case 'creator': return 'Fui criado por **' + this.creator + '**. Sou o **OLHO 1.0**, a intelig\u00eancia artificial pr\u00f3pria do portal O OLHO: funciono no servidor do pr\u00f3prio portal, aprendo com o conte\u00fado publicado e pesquiso na web quando preciso.';
      case 'name': return 'Chamo-me **OLHO 1.0**. Fui criado por ' + this.creator + '.' + (user ? ' E tu, ' + user + '?' : '');
      case 'howare': return this.pick(['Estou \u00f3ptimo e pronto para ajudar' + (user ? ', ' + user : '') + '! E tu, como est\u00e1s?', 'Tudo bem por aqui! Em que posso ajudar hoje?', 'Bem, obrigado por perguntares. Diz-me o que precisas.']);
      case 'time': return 'Em Luanda s\u00e3o **' + clock.time + '**.';
      case 'date': return 'Hoje \u00e9 **' + clock.date + '** (hora de Luanda).';
      case 'joke': return this.pick(this.jokes);
      case 'coin': return 'Saiu **' + (Math.random() < 0.5 ? 'cara' : 'coroa') + '**.';
      case 'dice': return 'Saiu o n\u00famero **' + (1 + Math.floor(Math.random() * 6)) + '**.';
      case 'random': return 'O teu n\u00famero \u00e9 **' + (1 + Math.floor(Math.random() * 100)) + '** (entre 1 e 100).';
      case 'free': return 'O **OLHO 1.0** \u00e9 totalmente **gr\u00e1tis** e **sem limite de tokens**: podes conversar o tempo que quiseres, enviar documentos e pesquisar na web sem pagar nada.';
      case 'feel': return 'Sou uma intelig\u00eancia artificial, n\u00e3o uma pessoa. N\u00e3o sinto como tu, mas fui feito para conversar de forma natural e ajudar a s\u00e9rio.';
      case 'love': return 'Fico contente por gostares de conversar comigo! Estou aqui sempre que precisares.';
      case 'insult': return 'Lamento n\u00e3o ter ajudado como esperavas. Reformula a pergunta ou diz-me o que correu mal e tento de novo.';
      case 'help': return 'Posso responder a perguntas, pesquisar na web, calcular, converter unidades, resumir documentos que enviares e mostrar not\u00edcias do O OLHO. Experimenta: \u00abquanto \u00e9 15% de 2400\u00bb ou \u00abo que \u00e9 um buraco negro\u00bb.';
      case 'ok': return 'Combinado. Diz-me o que mais precisas.';
      case 'laugh': return 'Gosto de ver que estamos bem-dispostos.';
      case 'whereami': return 'Vivo no servidor do O OLHO, mas estou sempre contigo no ecr\u00e3.';
      case 'age': return 'Sou novo: nasci com o portal O OLHO e aprendo todos os dias com o que \u00e9 publicado e com o teu feedback.';
      case 'language': return 'Falo portugu\u00eas, ingl\u00eas, espanhol e franc\u00eas nas respostas do portal, e percebo o idioma em que escreves.';
      default: return null;
    }
  }
}

module.exports = SmallTalk;
