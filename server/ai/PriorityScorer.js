'use strict';
const Tokenizer = require('./Tokenizer');

class PriorityScorer {
  score(item, source, topicSources) {
    let s = { alta: 20, media: 12, baixa: 4, nao_avaliada: 8 }[source ? source.reliability : 'nao_avaliada'] || 8;
    if (item.categorySlug) s += 18 + Math.round((item.categoryConfidence || 0) * 6);
    s += { angola: 22, africa: 13, internacional: 4 }[item.scope] || 0;
    const age = (Date.now() - new Date(item.publishedAt || item.fetchedAt).getTime()) / 36e5;
    s += Math.max(0, 14 - age / 4);
    s += Math.min(Math.max((topicSources || 1) - 1, 0) * 8, 24);
    s += Math.min((item.entities || []).filter((e) => e.known).length * 2, 8);
    if (/\b(urgente|critic[oa]|zero-day|ransomware|violacao|breach|ataque|vazamento|fuga de dados|emergencia|apagao)\b/.test(Tokenizer.normalize(item.title))) s += 10;
    return Math.max(0, Math.min(100, Math.round(s)));
  }
}

module.exports = PriorityScorer;
