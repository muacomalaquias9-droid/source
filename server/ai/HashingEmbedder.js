'use strict';
const Tokenizer = require('./Tokenizer');

class HashingEmbedder {
  constructor(dimensions) {
    this.dim = dimensions || 128;
  }

  hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  embed(text) {
    const tokens = Tokenizer.tokens(text);
    const vector = new Float64Array(this.dim);
    const add = (feature, weight) => {
      const h = this.hash(feature);
      vector[h % this.dim] += (h & 0x80000000 ? -1 : 1) * weight;
    };
    const tf = Tokenizer.termFrequency(tokens);
    for (const [term, count] of tf) {
      add(term, 1 + Math.log(count));
      if (term.length >= 6) for (let i = 0; i < term.length - 3; i++) add('#' + term.slice(i, i + 4), 0.25);
    }
    for (const bg of Tokenizer.bigrams(tokens)) add(bg, 0.6);
    let norm = 0;
    for (const v of vector) norm += v * v;
    norm = Math.sqrt(norm) || 1;
    return Array.from(vector, (v) => Math.round((v / norm) * 1000) / 1000);
  }

  cosine(a, b) {
    if (!a || !b || a.length !== b.length || !a.length) return 0;
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
  }

  fingerprint(text) {
    const weights = new Array(32).fill(0);
    for (const t of Tokenizer.tokens(text)) {
      const h = this.hash(t);
      for (let i = 0; i < 32; i++) weights[i] += (h >>> i) & 1 ? 1 : -1;
    }
    return weights.reduce((acc, w, i) => acc | ((w > 0 ? 1 : 0) << i), 0) >>> 0;
  }

  hamming(a, b) {
    let x = (a ^ b) >>> 0;
    let n = 0;
    while (x) { n += x & 1; x >>>= 1; }
    return n;
  }
}

module.exports = HashingEmbedder;
