'use strict';
const Tokenizer = require('./Tokenizer');

class Summarizer {
  summarize(text, count, hint) {
    const sentences = Tokenizer.sentences(text);
    if (!sentences.length) return String(text || '').trim().slice(0, 300);
    if (sentences.length <= (count || 2)) return sentences.join(' ');
    const tokenSets = sentences.map((s) => new Set(Tokenizer.tokens(s)));
    const tf = new Map();
    for (const set of tokenSets) for (const t of set) tf.set(t, (tf.get(t) || 0) + 1);
    const hintTokens = new Set(Tokenizer.tokens(hint || ''));
    const scores = sentences.map((s, i) => {
      let score = 0;
      for (const t of tokenSets[i]) score += (tf.get(t) || 0) + (hintTokens.has(t) ? 2 : 0);
      score = score / Math.max(tokenSets[i].size, 1);
      const position = i === 0 ? 1.4 : i < 3 ? 1.15 : 1;
      const number = /\d/.test(s) ? 1.08 : 1;
      const len = s.length < 40 ? 0.6 : s.length > 320 ? 0.75 : 1;
      return score * position * number * len;
    });
    const chosen = [];
    const order = scores.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]);
    for (const [, i] of order) {
      if (chosen.length >= (count || 2)) break;
      const redundant = chosen.some((j) => Tokenizer.jaccard([...tokenSets[i]], [...tokenSets[j]]) > 0.6);
      if (!redundant) chosen.push(i);
    }
    return chosen.sort((a, b) => a - b).map((i) => sentences[i]).join(' ');
  }

  keywords(text, limit) {
    const tokens = Tokenizer.tokens(text);
    const tf = Tokenizer.termFrequency(tokens);
    const display = new Map();
    for (const w of Tokenizer.raw(text)) { const s = Tokenizer.stem(w); if (!display.has(s) && !Tokenizer.isStop(w) && w.length > 3) display.set(s, w); }
    return [...tf].filter(([t]) => display.has(t) && !/^\d+$/.test(t)).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, limit || 8).map(([t]) => display.get(t));
  }
}

module.exports = Summarizer;
