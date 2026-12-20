'use strict';
const Tokenizer = require('./Tokenizer');

class DuplicateDetector {
  constructor(embedder, settings) {
    this.embedder = embedder;
    this.settings = settings;
  }

  compare(a, b) {
    const ta = Tokenizer.tokens(a.title);
    const tb = Tokenizer.tokens(b.title);
    const jaccard = Tokenizer.jaccard(ta, tb);
    const dice = Tokenizer.trigramDice(a.title, b.title);
    const titleSim = Math.max(jaccard, dice * 0.9);
    const cosine = this.embedder.cosine(a.vector, b.vector);
    const ea = (a.entities || []).filter((e) => e.known || e.type === 'cve').map((e) => Tokenizer.normalize(e.text));
    const eb = (b.entities || []).filter((e) => e.known || e.type === 'cve').map((e) => Tokenizer.normalize(e.text));
    const entityOverlap = Tokenizer.jaccard(ea, eb);
    const hours = Math.abs(new Date(a.publishedAt || a.fetchedAt) - new Date(b.publishedAt || b.fetchedAt)) / 36e5;
    const time = Math.exp(-hours / 36);
    const sameCategory = a.categorySlug && a.categorySlug === b.categorySlug ? 1 : 0;
    const score = 0.3 * titleSim + 0.35 * Math.max(cosine, 0) + 0.2 * entityOverlap + 0.1 * time + 0.05 * sameCategory;
    const hamming = a.fingerprint && b.fingerprint ? this.embedder.hamming(Number(a.fingerprint), Number(b.fingerprint)) : 32;
    const evidence = [];
    if (titleSim >= 0.45) evidence.push('titulos semelhantes (' + titleSim.toFixed(2) + ')');
    if (cosine >= 0.55) evidence.push('texto semanticamente proximo (' + cosine.toFixed(2) + ')');
    if (entityOverlap >= 0.4) evidence.push('entidades em comum (' + entityOverlap.toFixed(2) + ')');
    if (hamming <= 6) evidence.push('impressao digital quase igual');
    if (hours <= 72) evidence.push('publicados em janela de ' + Math.round(hours) + ' h');
    const strong = evidence.filter((e) => !e.startsWith('publicados')).length;
    const threshold = this.settings.get('ia.limiarDuplicado', 0.68);
    return { score: Math.round(score * 1000) / 1000, titleSim, cosine, entityOverlap, hours, evidence, same: score >= threshold && strong >= 2 && hours <= 72, related: score >= 0.45 };
  }

  best(item, candidates) {
    let top = null;
    for (const c of candidates) {
      if (c.id === item.id) continue;
      const result = this.compare(item, c);
      if (!top || result.score > top.result.score) top = { candidate: c, result };
    }
    return top;
  }
}

module.exports = DuplicateDetector;
