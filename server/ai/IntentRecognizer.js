'use strict';
const Tokenizer = require('./Tokenizer');

class IntentRecognizer {
  constructor() {
    this.rules = [
      ['greeting', /^(ola|oi|bom dia|boa tarde|boa noite|hello|hi|hey|hola|bonjour|salut|buenas)\b/],
      ['thanks', /\b(obrigad[oa]|agradec|thanks|thank you|gracias|merci)\b/],
      ['bye', /\b(adeus|tchau|ate logo|bye|goodbye|adios|au revoir)\b/],
      ['identity', /\b(quem es|quem es tu|quem es voce|o que es tu|who are you|what are you|quien eres|qui es-tu|qui etes)\b/],
      ['capabilities', /\b(o que (podes|consegues|sabes|sabe|pode) fazer|como (me )?podes ajudar|what can you do|que puedes hacer|que peux-tu)\b/],
      ['summarize', /\b(resum[aeo]|resumir|resumo|sintetiz[ae]|summari[sz]e|summary|resume[nr]?|resumen)\b/],
      ['trends', /\b(tendencia|tendencias|em alta|emergente|emergentes|trending|trends?|mais falados|mais cobertos|temas quentes|tendances|tendencias)\b/],
      ['latest', /\b(ultimas|ultimos|novidades|mais recentes|noticias de hoje|o que ha de novo|latest|what'?s new|recent news|derniere?s|ultimas noticias)\b/],
      ['newsletter', /\b(newsletter|boletim|subscrev|subscri[cç]|inscrev|subscribe|unsubscribe|boletin)\b/],
      ['language', /\b(idioma|idiomas|lingua|traduz|traduzir|language|translate|langue)\b/],
      ['account', /\b(minha conta|criar conta|registar|registo|palavra-passe|password|senha|login|entrar na conta|my account|sign up|sign in)\b/],
      ['about', /\b(como funciona|o que e o o olho|sobre o o olho|politica editorial|about o olho|how does o olho)\b/],
      ['explain', /\b(o que (e|sao|significa)|que (e|sao) |explica|explique|explicar|defini[rc]|significado|what (is|are)|explain|define|que (es|son)|qu'est-ce)\b/]
    ];
  }

  recognize(text) {
    const norm = Tokenizer.normalize(text).replace(/[?!.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
    for (const [intent, re] of this.rules) if (re.test(norm)) return { intent, norm };
    return { intent: 'search', norm };
  }
}

module.exports = IntentRecognizer;
