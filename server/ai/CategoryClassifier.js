'use strict';
const Tokenizer = require('./Tokenizer');
const { categories } = require('./Lexicon');

class CategoryClassifier {
  constructor(store) {
    this.store = store;
    this.counts = {};
    this.totals = {};
    this.vocab = new Set();
    this.docs = 0;
    this.restore();
  }

  seed() {
    for (const [slug, words] of Object.entries(categories)) {
      for (const w of words.split(/\s+/)) this.learnTokens(slug, Tokenizer.tokens(w, { stop: false }), 6);
    }
  }

  restore() {
    const saved = this.store.load();
    if (saved && saved.counts) {
      this.counts = saved.counts;
      this.docs = saved.docs || 0;
      for (const slug of Object.keys(this.counts)) {
        this.totals[slug] = Object.values(this.counts[slug]).reduce((a, b) => a + b, 0);
        for (const t of Object.keys(this.counts[slug])) this.vocab.add(t);
      }
    } else {
      this.seed();
    }
    for (const slug of Object.keys(categories)) if (!this.counts[slug]) { this.counts[slug] = {}; this.totals[slug] = 0; }
  }

  learnTokens(slug, tokens, weight) {
    if (!this.counts[slug]) { this.counts[slug] = {}; this.totals[slug] = 0; }
    for (const t of tokens) {
      this.counts[slug][t] = (this.counts[slug][t] || 0) + weight;
      this.totals[slug] += weight;
      this.vocab.add(t);
    }
  }

  learn(slug, text) {
    if (!categories[slug]) return;
    this.learnTokens(slug, Tokenizer.tokens(text), 1);
    this.docs++;
    if (this.docs % 10 === 0) this.persist();
  }

  persist() {
    const trimmed = {};
    for (const [slug, map] of Object.entries(this.counts)) {
      trimmed[slug] = Object.fromEntries(Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 2500));
    }
    this.store.save({ counts: trimmed, docs: this.docs });
  }

  classify(text) {
    const tokens = Tokenizer.tokens(text);
    if (!tokens.length) return { slug: '', confidence: 0, scores: {} };
    const slugs = Object.keys(categories);
    const v = this.vocab.size + 1;
    const raw = {};
    let hits = 0;
    for (const slug of slugs) {
      let score = Math.log(1 / slugs.length);
      for (const t of tokens) {
        const c = this.counts[slug][t] || 0;
        if (c) hits++;
        score += Math.log((c + 0.1) / (this.totals[slug] + 0.1 * v));
      }
      raw[slug] = score;
    }
    if (hits < 2) return { slug: '', confidence: 0, scores: {} };
    const max = Math.max(...Object.values(raw));
    const exp = Object.fromEntries(Object.entries(raw).map(([k, s]) => [k, Math.exp((s - max) / Math.max(tokens.length * 0.35, 1))]));
    const sum = Object.values(exp).reduce((a, b) => a + b, 0);
    const scores = Object.fromEntries(Object.entries(exp).map(([k, s]) => [k, Math.round((s / sum) * 1000) / 1000]));
    const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
    return { slug: best[0], confidence: best[1], scores };
  }
}

module.exports = CategoryClassifier;
