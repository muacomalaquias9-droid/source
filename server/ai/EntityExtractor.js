'use strict';
const Tokenizer = require('./Tokenizer');
const { gazetteer } = require('./Lexicon');

class EntityExtractor {
  constructor() {
    this.entries = gazetteer.map(([name, type, scope]) => ({ name, type, scope, key: Tokenizer.normalize(name) })).sort((a, b) => b.key.length - a.key.length);
    this.byKey = new Map(this.entries.map((e) => [e.key, e]));
  }

  extract(text, limit) {
    const found = new Map();
    const source = String(text || '');
    const norm = Tokenizer.normalize(source);
    const add = (name, type, extra) => {
      const key = Tokenizer.normalize(name);
      const cur = found.get(key) || { text: name, type, count: 0, ...(extra || {}) };
      cur.count++;
      found.set(key, cur);
    };
    for (const e of this.entries) {
      if (e.key.length < 2) continue;
      const re = new RegExp('(^|[^a-z0-9])' + e.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9])', 'g');
      const m = norm.match(re);
      if (m) for (let i = 0; i < m.length; i++) add(e.name, e.type, { scope: e.scope, known: true });
    }
    for (const m of source.matchAll(/\bCVE-\d{4}-\d{4,7}\b/g)) add(m[0], 'cve');
    for (const m of source.matchAll(/(?:US\$|\$|\u20ac|USD|AOA|Kz)\s?\d[\d.,]*(?:\s?(?:mil milh\u00f5es|mil milhoes|milh\u00f5es|milhoes|bili\u00f5es|biliao|million|billion|mil))?/gi)) add(m[0].trim(), 'valor');
    for (const m of source.matchAll(/\b\d+(?:[.,]\d+)?\s?%/g)) add(m[0].replace(/\s/g, ''), 'percentagem');
    const sentences = Tokenizer.sentences(source);
    for (const s of sentences) {
      const re = /(?:^|[\s(\u201c"])((?:\p{Lu}[\p{L}\u2019'-]+)(?:\s+(?:de|da|do|dos|das|of|the|and|e)\s+|\s+)(?:\p{Lu}[\p{L}\u2019'-]+)(?:\s+\p{Lu}[\p{L}\u2019'-]+){0,2})/gu;
      for (const m of s.matchAll(re)) {
        const name = m[1].trim();
        if (name.length > 4 && !this.byKey.has(Tokenizer.normalize(name))) add(name, 'nome');
      }
    }
    for (const m of source.matchAll(/\b[A-Z]{3,6}\b/g)) {
      if (!Tokenizer.isStop(Tokenizer.normalize(m[0])) && !/^(CVE|US|USD|AOA|KZ|HTTP|HTML|PDF)$/.test(m[0])) add(m[0], 'sigla');
    }
    return [...found.values()].sort((a, b) => (b.known ? 2 : 0) + b.count - ((a.known ? 2 : 0) + a.count)).slice(0, limit || 14).map(({ text, type, count, scope }) => ({ text, type, count, scope: scope || '' }));
  }

  scope(text, entities) {
    const norm = Tokenizer.normalize(text);
    const list = entities || this.extract(text, 30);
    if (list.some((e) => e.scope === 'angola') || /\bangol(a|ano|anos|ana|anas)\b/.test(norm)) return 'angola';
    if (list.some((e) => e.scope === 'africa') || /\bafric(a|ano|anos|ana|anas|an)\b/.test(norm)) return 'africa';
    return 'internacional';
  }
}

module.exports = EntityExtractor;
