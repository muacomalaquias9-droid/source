'use strict';
const Tokenizer = require('./Tokenizer');
const IntentRecognizer = require('./IntentRecognizer');
const ResponseComposer = require('./ResponseComposer');
const Text = require('../core/Text');
const ContentFormatter = require('../core/ContentFormatter');

class ChatEngine {
  constructor(ia, db, settings) {
    this.ia = ia;
    this.db = db;
    this.settings = settings;
    this.intents = new IntentRecognizer();
    this.say = new ResponseComposer();
  }

  articleRef(a) {
    return { kind: 'artigo', title: a.title, url: '/pagina=?' + a.publicId, meta: Text.formatDate(a.publishedAt) };
  }

  bestSentence(text, query) {
    const q = new Set(Tokenizer.tokens(query));
    let best = '';
    let top = -1;
    for (const s of Tokenizer.sentences(text)) {
      const hit = Tokenizer.tokens(s).filter((t) => q.has(t)).length;
      if (hit > top) { top = hit; best = s; }
    }
    return Text.truncate(best || String(text).slice(0, 220), 240);
  }

  cleanQuery(norm) {
    return norm.replace(/\b(o que (e|sao|significa)|que (e|sao)|explica(r)?|explique|defini(r|cao)?|significado|what (is|are)|explain|define|que (es|son)|qu'est-ce que|resum[aeo]r?|resumo|me|sobre|about|acerca|de|da|do|a|o|um|uma|noticias?|news|artigo|pesquisa|procura|procurar|encontra|mostra|mostrar|fala|falar)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }

  published() {
    return this.db.articles.find({ status: 'publicado' }, { sort: '-publishedAt' });
  }

  detectCategory(text) {
    const norm = Tokenizer.normalize(text);
    for (const c of this.db.categories.snapshot()) {
      const names = [c.slug.replace(/-/g, ' '), Tokenizer.normalize(c.name).split(/ e /)[0]];
      if (names.some((n) => n.length > 3 && norm.includes(n))) return c;
    }
    const cls = this.ia.classifier.classify(text);
    return cls.confidence > 0.55 && cls.slug ? this.db.categories.byUnique('slug', cls.slug) : null;
  }

  respond(input) {
    const lang = input.lang || 'pt';
    const say = (key, vars) => this.say.phrase(lang, key, vars);
    const { intent, norm } = this.intents.recognize(input.text);
    const reply = (text, refs, extra) => ({ intent, text, refs: refs || [], confidence: 1, answered: true, ...(extra || {}) });
    switch (intent) {
      case 'greeting': return reply(say('greeting'));
      case 'thanks': return reply(say('thanks'));
      case 'bye': return reply(say('bye'));
      case 'identity': return reply(say('identity'));
      case 'capabilities': return reply(say('capabilities'));
      case 'newsletter': return reply(say('newsletter'));
      case 'account': return reply(say('account'));
      case 'language': return reply(say('language'));
      case 'about': return reply(say('about'));
      case 'latest': return this.latest(input, say, reply);
      case 'trends': return this.trendsReply(input, say, reply);
      case 'summarize': return this.summarize(input, norm, say, reply);
      default: return this.answer(input, intent, norm, say, reply, lang);
    }
  }

  latest(input, say, reply) {
    const category = this.detectCategory(input.text);
    let list = this.published();
    if (category) list = list.filter((a) => a.categoryId === category.id);
    const cat = category ? ' \u2014 ' + category.name : '';
    if (!list.length) return reply(say('latest_none', { cat }), [], { confidence: 0.6 });
    const top = list.slice(0, 5);
    return reply(say('latest', { cat }) + '\n' + top.map((a) => '\u2022 **' + a.title + '**').join('\n'), top.map((a) => this.articleRef(a)));
  }

  trendsReply(input, say, reply) {
    if (input.staff) {
      const data = this.ia.trends.cache || this.ia.computeTrends();
      const rows = [...data.trending, ...data.emerging].slice(0, 8);
      if (!rows.length) return reply(say('trends_none'), [], { confidence: 0.5 });
      return reply(say('trends_staff', { h: data.windowHours }) + '\n' + rows.map((r) => '\u2022 **' + r.term + '** \u2014 ' + r.items + ' itens, ' + r.sources + ' fontes' + (r.emerging ? ' (emergente)' : '')).join('\n'), []);
    }
    const days = 30;
    const since = Date.now() - days * 864e5;
    const counts = new Map();
    for (const a of this.published()) {
      if (new Date(a.publishedAt).getTime() < since) continue;
      for (const t of a.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    }
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const most = this.db.articles.find({ status: 'publicado' }, { sort: '-views', limit: 3 }).filter((a) => a.views > 0);
    if (!top.length && !most.length) return reply(say('trends_none'), [], { confidence: 0.5 });
    let text = '';
    if (top.length) text += say('trends', { d: days }) + '\n' + top.map(([t, n]) => '\u2022 **' + t + '** (' + n + ')').join('\n');
    if (most.length) text += (text ? '\n\n' : '') + say('most_read') + '\n' + most.map((a) => '\u2022 **' + a.title + '**').join('\n');
    return reply(text, most.map((a) => this.articleRef(a)));
  }

  summarize(input, norm, say, reply) {
    const id = (norm.match(/\b\d{5,8}\b/) || [])[0];
    let article = id ? this.db.articles.byUnique('publicId', id) : null;
    if (article && article.status !== 'publicado') article = null;
    if (!article) {
      const query = this.cleanQuery(norm);
      const hit = this.ia.retrieve(query, { types: ['a'], limit: 1 })[0];
      if (hit && hit.hybrid > 0.4) article = this.db.articles.get(hit.refId);
    }
    if (!article) return reply(say('summary_missing'), [], { confidence: 0.3, answered: false });
    const plain = ContentFormatter.toPlain(article.body);
    const summary = this.ia.summarizer.summarize(plain || article.summary, 3, article.title);
    return reply(say('summary', { title: article.title }) + '\n' + (summary || article.summary) + '\n\n' + say('summary_source'), [this.articleRef(article)]);
  }

  answer(input, intent, norm, say, reply, lang) {
    let query = this.cleanQuery(norm);
    const previous = (input.history || []).filter((m) => m.role === 'utilizador').slice(-2, -1)[0];
    if (Tokenizer.tokens(query).length <= 2 && previous && intent === 'search') query = this.cleanQuery(Tokenizer.normalize(previous.text)) + ' ' + query;
    const types = input.staff ? ['k', 'a', 'i'] : ['k', 'a'];
    const hits = this.ia.retrieve(query || norm, { types, limit: 6 }).filter((h) => h.coverage >= 0.34 && h.hybrid >= 0.3);
    if (!hits.length) return reply(say('unknown'), [], { confidence: 0, answered: false });
    const refs = [];
    const lines = [];
    const kb = hits.find((h) => h.type === 'k' && (intent === 'explain' || h.coverage >= 0.5));
    let text = '';
    if (kb) {
      const entry = this.db.knowledge.get(kb.refId);
      this.db.knowledge.update(entry.id, { hits: entry.hits + 1 });
      text += '**' + entry.title + '**\n' + entry.answer;
      if (lang !== entry.language && this.say.phrase(lang, 'note_pt')) text += '\n' + this.say.phrase(lang, 'note_pt');
      refs.push({ kind: 'conhecimento', title: entry.title, url: '', meta: say('kb_from') });
    }
    const articleHits = hits.filter((h) => h.type === 'a' || h.type === 'i').slice(0, kb ? 3 : 4);
    for (const h of articleHits) {
      if (h.type === 'a') {
        const a = this.db.articles.get(h.refId);
        if (!a) continue;
        lines.push('\u2022 **' + a.title + '** \u2014 ' + this.bestSentence(a.summary || ContentFormatter.toPlain(a.body), query));
        refs.push(this.articleRef(a));
      } else {
        const it = this.db.items.get(h.refId);
        if (!it) continue;
        const src = this.db.sources.get(it.sourceId);
        lines.push('\u2022 **' + it.title + '** \u2014 ' + (src ? src.name : 'fonte') + ' (fonte monitorizada)');
        refs.push({ kind: 'fonte', title: it.title, url: it.url, meta: src ? src.name : '' });
      }
    }
    if (lines.length) text += (text ? '\n\n' + say('related') : say('search', { n: lines.length, q: query || input.text })) + '\n' + lines.join('\n');
    const top = hits[0];
    return reply(text, refs, { confidence: Math.round(top.hybrid * 100) / 100, answered: true });
  }
}

module.exports = ChatEngine;
