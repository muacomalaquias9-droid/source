'use strict';
const Tokenizer = require('./Tokenizer');

class TrendEngine {
  constructor() {
    this.cache = null;
  }

  candidates(item) {
    const out = new Map();
    const add = (display, key) => { const k = key || Tokenizer.normalize(display); if (!out.has(k)) out.set(k, display); };
    for (const e of item.entities || []) if (e.known || e.type === 'nome' || e.type === 'cve') add(e.text);
    for (const w of item.keywords || []) if (w.length > 4) add(w, Tokenizer.stem(Tokenizer.normalize(w)));
    const raw = String(item.title || '').split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
    for (let i = 0; i < raw.length - 1; i++) {
      const a = Tokenizer.normalize(raw[i]);
      const b = Tokenizer.normalize(raw[i + 1]);
      if (a.length > 3 && b.length > 3 && !Tokenizer.isStop(a) && !Tokenizer.isStop(b)) add(raw[i] + ' ' + raw[i + 1], a + '_' + b);
    }
    return out;
  }

  compute(items, windowHours, categoryNames) {
    const hours = windowHours || 48;
    const now = Date.now();
    const win = hours * 36e5;
    const baseWindow = 7 * 24 * 36e5;
    const stats = new Map();
    for (const item of items) {
      const t = new Date(item.publishedAt || item.fetchedAt).getTime();
      if (!t) continue;
      const age = Math.max(now - t, 0);
      if (age > win + baseWindow) continue;
      for (const [key, display] of this.candidates(item)) {
        const s = stats.get(key) || { key, display, recent: [], sources: new Set(), baseline: 0, first: t, cats: new Map() };
        if (age <= win) {
          s.recent.push(item);
          s.sources.add(item.sourceId || item.authorId || 'portal');
          if (item.categorySlug) s.cats.set(item.categorySlug, (s.cats.get(item.categorySlug) || 0) + 1);
        } else {
          s.baseline++;
        }
        s.first = Math.min(s.first, t);
        if (display.length > s.display.length && display.split(' ').length === s.display.split(' ').length) s.display = display;
        stats.set(key, s);
      }
    }
    const rows = [];
    for (const s of stats.values()) {
      if (s.recent.length < 2 || s.sources.size < 2) continue;
      const baselineRate = s.baseline / (baseWindow / win);
      const ratio = (s.recent.length + 1) / (baselineRate + 1);
      const category = [...s.cats].sort((a, b) => b[1] - a[1])[0];
      rows.push({
        term: s.display,
        items: s.recent.length,
        sources: s.sources.size,
        baseline: s.baseline,
        ratio: Math.round(ratio * 100) / 100,
        score: Math.round(s.sources.size * Math.log2(1 + s.recent.length) * Math.min(ratio, 6) * 10) / 10,
        category: category ? category[0] : '',
        categoryName: category && categoryNames ? categoryNames[category[0]] || '' : '',
        emerging: s.baseline <= 1 && ratio >= 2.5,
        firstSeen: new Date(s.first).toISOString(),
        timeline: this.timeline(s.recent, now, win),
        related: s.recent.slice().sort((a, b) => new Date(b.publishedAt || b.fetchedAt) - new Date(a.publishedAt || a.fetchedAt)).slice(0, 5).map((i) => ({ id: i.id, title: i.title, url: i.url, publishedAt: i.publishedAt || i.fetchedAt })),
        nature: 'atividade_observada_nas_fontes'
      });
    }
    rows.sort((a, b) => b.score - a.score);
    const trending = rows.filter((r) => !r.emerging).slice(0, 12);
    const emerging = rows.filter((r) => r.emerging).slice(0, 12);
    const result = { generatedAt: new Date().toISOString(), windowHours: hours, trending, emerging, suggestions: this.suggest([...trending, ...emerging].slice(0, 8), items) };
    this.cache = result;
    return result;
  }

  timeline(items, now, win) {
    const buckets = 8;
    const size = win / buckets;
    const out = Array.from({ length: buckets }, (_, i) => ({ t: new Date(now - win + i * size).toISOString(), count: 0 }));
    for (const item of items) {
      const t = new Date(item.publishedAt || item.fetchedAt).getTime();
      const idx = Math.min(buckets - 1, Math.max(0, Math.floor((t - (now - win)) / size)));
      out[idx].count++;
    }
    return out;
  }

  suggest(trends, items) {
    const investigations = [];
    const interviews = [];
    const opportunities = [];
    for (const t of trends) {
      investigations.push({ topic: t.term, angle: 'O que se sabe, o que falta confirmar e quem e afectado em Angola e em Africa', basis: t.items + ' itens em ' + t.sources + ' fontes' });
      interviews.push({ topic: t.term, profile: 'Especialista ou responsavel institucional da area' + (t.categoryName ? ' (' + t.categoryName + ')' : '') });
      const local = items.some((i) => i.scope === 'angola' && this.candidates(i).has(Tokenizer.normalize(t.term).replace(/ /g, '_')));
      opportunities.push({ topic: t.term, note: local ? 'Existe cobertura angolana nas fontes monitorizadas; procurar angulo exclusivo.' : 'Sem cobertura angolana observada nas fontes monitorizadas: oportunidade de angulo local.' });
    }
    return { investigations, interviews, opportunities };
  }
}

module.exports = TrendEngine;
