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
      case 'creator': return 'Fui criado por **' + this.creator + '**. Sou o **O OLHO IA**, a intelig\u00eancia artificial pr\u00f3pria do portal O OLHO: funciono no servidor do pr\u00f3prio portal, aprendo com o conte\u00fado publicado e pesquiso na web quando preciso.';
      case 'name': return 'Chamo-me **O OLHO IA**. Fui criado por ' + this.creator + '.' + (user ? ' E tu, ' + user + '?' : '');
      case 'howare': return this.pick(['Estou \u00f3ptimo e pronto para ajudar' + (user ? ', ' + user : '') + '! E tu, como est\u00e1s?', 'Tudo bem por aqui! Em que posso ajudar hoje?', 'Bem, obrigado por perguntares. Diz-me o que precisas.']);
      case 'time': return 'Em Luanda s\u00e3o **' + clock.time + '**.';
      case 'date': return 'Hoje \u00e9 **' + clock.date + '** (hora de Luanda).';
      case 'joke': return this.pick(this.jokes);
      case 'coin': return 'Saiu **' + (Math.random() < 0.5 ? 'cara' : 'coroa') + '**.';
      case 'dice': return 'Saiu o n\u00famero **' + (1 + Math.floor(Math.random() * 6)) + '**.';
      case 'random': return 'O teu n\u00famero \u00e9 **' + (1 + Math.floor(Math.random() * 100)) + '** (entre 1 e 100).';
      case 'free': return 'O **O OLHO IA** \u00e9 totalmente **gr\u00e1tis** e **sem limite de tokens**: podes conversar o tempo que quiseres, enviar documentos e pesquisar na web sem pagar nada.';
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
