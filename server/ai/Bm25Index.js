'use strict';
const Tokenizer = require('./Tokenizer');

class Bm25Index {
  constructor() {
    this.k1 = 1.4;
    this.b = 0.75;
    this.clear();
  }

  clear() {
    this.postings = new Map();
    this.lengths = new Map();
    this.meta = new Map();
    this.total = 0;
  }

  add(id, text, meta) {
    this.remove(id);
    const tokens = Tokenizer.tokens(text);
    const tf = Tokenizer.termFrequency(tokens);
    for (const [term, count] of tf) {
      if (!this.postings.has(term)) this.postings.set(term, new Map());
      this.postings.get(term).set(id, count);
    }
    this.lengths.set(id, tokens.length);
    this.meta.set(id, { ...(meta || {}), terms: [...tf.keys()] });
    this.total += tokens.length;
  }

  remove(id) {
    const m = this.meta.get(id);
    if (!m) return;
    for (const term of m.terms) {
      const p = this.postings.get(term);
      if (p) { p.delete(id); if (!p.size) this.postings.delete(term); }
    }
    this.total -= this.lengths.get(id) || 0;
    this.lengths.delete(id);
    this.meta.delete(id);
  }

  get size() {
    return this.lengths.size;
  }

  search(query, limit, filter) {
    const terms = Tokenizer.tokens(query);
    if (!terms.length || !this.size) return [];
    const avg = this.total / this.size || 1;
    const scores = new Map();
    for (const term of new Set(terms)) {
      const p = this.postings.get(term);
      if (!p) continue;
      const idf = Math.log(1 + (this.size - p.size + 0.5) / (p.size + 0.5));
      for (const [id, tf] of p) {
        const len = this.lengths.get(id);
        const s = idf * ((tf * (this.k1 + 1)) / (tf + this.k1 * (1 - this.b + (this.b * len) / avg)));
        scores.set(id, (scores.get(id) || 0) + s);
      }
    }
    let rows = [...scores].map(([id, score]) => ({ id, score, meta: this.meta.get(id) }));
    if (filter) rows = rows.filter((r) => filter(r.meta));
    return rows.sort((a, b) => b.score - a.score).slice(0, limit || 10);
  }
}

module.exports = Bm25Index;
