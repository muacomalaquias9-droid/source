'use strict';
const Stopwords = require('./Stopwords');

class Tokenizer {
  static normalize(text) {
    return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  static raw(text) {
    return Tokenizer.normalize(text).match(/[a-z0-9]+/g) || [];
  }

  static stem(word) {
    if (word.length < 5) return word;
    const rules = [['amentos', ''], ['imentos', ''], ['amento', ''], ['imento', ''], ['acoes', 'ac'], ['acao', 'ac'], ['mente', ''], ['idades', ''], ['idade', ''], ['istas', 'ist'], ['ista', 'ist'], ['adores', ''], ['ador', ''], ['ando', ''], ['endo', ''], ['indo', ''], ['ados', ''], ['adas', ''], ['ado', ''], ['ada', ''], ['ings', ''], ['ing', ''], ['edly', ''], ['ed', ''], ['ies', 'y'], ['es', ''], ['os', ''], ['as', ''], ['s', '']];
    for (const [suffix, replacement] of rules) {
      if (word.endsWith(suffix) && word.length - suffix.length >= 4) return word.slice(0, word.length - suffix.length) + replacement;
    }
    return word;
  }

  static isStop(word) {
    return Stopwords.pt.has(word) || Stopwords.en.has(word) || Stopwords.es.has(word) || Stopwords.fr.has(word);
  }

  static tokens(text, options) {
    const o = { stem: true, stop: true, min: 2, ...(options || {}) };
    const out = [];
    for (const w of Tokenizer.raw(text)) {
      if (w.length < o.min && !/^\d+$/.test(w)) continue;
      if (o.stop && Tokenizer.isStop(w)) continue;
      out.push(o.stem ? Tokenizer.stem(w) : w);
    }
    return out;
  }

  static bigrams(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length - 1; i++) out.push(tokens[i] + '_' + tokens[i + 1]);
    return out;
  }

  static termFrequency(tokens) {
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return tf;
  }

  static sentences(text) {
    const protectedText = String(text || '').replace(/\b(Sr|Sra|Dr|Dra|Eng|Prof|Exm|Av|n|art|etc|vs|U\.S|No)\./g, '$1\u2024').replace(/(\d)\.(\d)/g, '$1\u2024$2');
    return protectedText.split(/(?<=[.!?\u2026])\s+(?=[\p{Lu}\p{N}"\u201c\u00ab])/u).map((s) => s.replace(/\u2024/g, '.').trim()).filter((s) => s.length > 20);
  }

  static detectLanguage(text) {
    const words = Tokenizer.raw(text);
    if (words.length < 3) return 'pt';
    const hits = { pt: 0, en: 0, es: 0, fr: 0 };
    const unique = { pt: ['nao', 'uma', 'dos', 'das', 'com', 'para', 'sao', 'foi', 'pelo', 'pela', 'mais', 'seu', 'sua', 'ao', 'tem', 'ha'], en: ['the', 'and', 'with', 'for', 'that', 'this', 'from', 'are', 'was', 'have', 'has', 'will', 'which', 'their'], es: ['los', 'las', 'del', 'una', 'por', 'para', 'pero', 'sus', 'esta', 'como', 'fue', 'han', 'hay'], fr: ['les', 'des', 'une', 'pour', 'dans', 'avec', 'sont', 'est', 'qui', 'que', 'sur', 'aux', 'ete'] };
    for (const w of words) for (const [l, list] of Object.entries(unique)) if (list.includes(w)) hits[l]++;
    const best = Object.entries(hits).sort((a, b) => b[1] - a[1])[0];
    return best[1] === 0 ? 'pt' : best[0];
  }

  static jaccard(a, b) {
    const x = new Set(a);
    const y = new Set(b);
    if (!x.size || !y.size) return 0;
    let inter = 0;
    for (const v of x) if (y.has(v)) inter++;
    return inter / (x.size + y.size - inter);
  }

  static trigramDice(a, b) {
    const grams = (s) => { const t = '  ' + Tokenizer.normalize(s).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '; const set = new Set(); for (let i = 0; i < t.length - 2; i++) set.add(t.slice(i, i + 3)); return set; };
    const x = grams(a);
    const y = grams(b);
    if (!x.size || !y.size) return 0;
    let inter = 0;
    for (const g of x) if (y.has(g)) inter++;
    return (2 * inter) / (x.size + y.size);
  }
}

module.exports = Tokenizer;
