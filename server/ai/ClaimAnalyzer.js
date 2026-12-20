'use strict';
const Tokenizer = require('./Tokenizer');

class ClaimAnalyzer {
  constructor() {
    this.rules = [
      ['opiniao', /\b(opiniao|editorial|colunista|coluna de opiniao|opinion|op-ed|columnist|commentary)\b/, 'marcador de opiniao'],
      ['analise', /\b(analise|analysis|explainer|explicador|perspetiva|perspective)\b/, 'marcador de analise'],
      ['nao_verificado', /\b(rumor|rumores|supostamente|alegadamente|nao confirmado|por confirmar|poderia|reportedly|unconfirmed|allegedly|rumou?rs?|purported)\b/, 'linguagem de nao confirmacao'],
      ['alegacao', /\b(segundo|de acordo com|afirma|afirmou|garante|garantiu|acusa|acusou|denuncia|according to|claims?|claimed|says|said|accus(es|ed)|alleges?)\b/, 'atribuicao a uma fonte'],
      ['confirmado', /\b(confirmou|confirmado|confirmada|comunicado oficial|oficialmente|anunciou oficialmente|confirmed|officially|official statement|press release)\b/, 'confirmacao explicita']
    ];
  }

  classify(text, source) {
    const norm = Tokenizer.normalize(text);
    for (const [type, re, signal] of this.rules) {
      if (re.test(norm)) {
        if (type === 'confirmado' && !(source && ['alta', 'media'].includes(source.reliability))) continue;
        return { type, signals: [signal] };
      }
    }
    if (source && source.type === 'newsroom' && source.reliability === 'alta') return { type: 'confirmado', signals: ['comunicado de fonte oficial'] };
    return { type: 'nao_verificado', signals: ['sem marcadores de verificacao'] };
  }

  sentenceTypes(sentences, source) {
    return sentences.map((s) => ({ text: s, ...this.classify(s, source) }));
  }

  labels() {
    return { confirmado: 'Informacao confirmada', alegacao: 'Alegacao de fonte', nao_verificado: 'Nao verificado', analise: 'Analise editorial', opiniao: 'Opiniao' };
  }
}

module.exports = ClaimAnalyzer;
