'use strict';
const Tokenizer = require('./Tokenizer');
const HashingEmbedder = require('./HashingEmbedder');
const Bm25Index = require('./Bm25Index');
const CategoryClassifier = require('./CategoryClassifier');
const EntityExtractor = require('./EntityExtractor');
const Summarizer = require('./Summarizer');
const ClaimAnalyzer = require('./ClaimAnalyzer');
const DuplicateDetector = require('./DuplicateDetector');
const PriorityScorer = require('./PriorityScorer');
const TrendEngine = require('./TrendEngine');
const DraftComposer = require('./DraftComposer');
const ModelStore = require('./ModelStore');
const ContentFormatter = require('../core/ContentFormatter');
const { categories } = require('./Lexicon');

class OlhoIA {
  constructor(deps) {
    this.db = deps.db;
    this.settings = deps.settings;
    this.bus = deps.bus;
    this.logger = deps.logger;
    this.embedder = new HashingEmbedder(128);
    this.index = new Bm25Index();
    this.vectors = new Map();
    this.classifier = new CategoryClassifier(new ModelStore(deps.config.dataDir, 'classificador', deps.config.serverless));
    this.entities = new EntityExtractor();
    this.summarizer = new Summarizer();
    this.claims = new ClaimAnalyzer();
    this.detector = new DuplicateDetector(this.embedder, this.settings);
    this.scorer = new PriorityScorer();
    this.trends = new TrendEngine();
    this.composer = new DraftComposer(this.embedder, this.summarizer, this.claims);
    this.startedAt = new Date().toISOString();
    this.counters = { analyzed: 0, duplicates: 0, drafts: 0, errors: 0 };
  }

  categoryNames() {
    const out = {};
    for (const c of this.db.categories.snapshot()) out[c.slug] = c.name;
    return out;
  }

  put(id, text, meta) {
    this.index.add(id, text, meta);
    this.vectors.set(id, this.embedder.embed(text));
  }

  indexArticle(article) {
    const id = 'a:' + article.id;
    if (article.status !== 'publicado') { this.unindex(id); return; }
    const plain = ContentFormatter.toPlain(article.body);
    const text = (article.title + '. ').repeat(3) + article.subtitle + '. ' + article.summary + '. ' + (article.tags || []).join(' ') + '. ' + plain;
    this.put(id, text, { type: 'a', id: article.id, publicId: article.publicId, categoryId: article.categoryId, publishedAt: article.publishedAt });
  }

  indexKnowledge(entry) {
    const id = 'k:' + entry.id;
    if (!entry.active) { this.unindex(id); return; }
    this.put(id, (entry.title + '. ').repeat(3) + (entry.keywords || []).join(' ') + '. ' + entry.answer, { type: 'k', id: entry.id, language: entry.language });
  }

  indexItem(item) {
    if (!item.vector || !item.vector.length) return;
    const id = 'i:' + item.id;
    this.index.add(id, (item.title + '. ').repeat(2) + item.summary, { type: 'i', id: item.id });
    this.vectors.set(id, item.vector);
  }

  unindex(id) {
    this.index.remove(id);
    this.vectors.delete(id);
  }

  rebuildIndex() {
    this.index.clear();
    this.vectors.clear();
    for (const a of this.db.articles.snapshot()) if (a.status === 'publicado') this.indexArticle(a);
    for (const k of this.db.knowledge.snapshot()) this.indexKnowledge(k);
    for (const i of this.db.items.snapshot()) if (['analisado', 'duplicado', 'rascunho'].includes(i.status)) this.indexItem(i);
    return this.index.size;
  }

  retrieve(query, options) {
    const o = { types: ['a', 'k'], limit: 6, ...(options || {}) };
    const qTokens = [...new Set(Tokenizer.tokens(query))];
    if (!qTokens.length) return [];
    const hits = this.index.search(query, 30, (m) => o.types.includes(m.type));
    if (!hits.length) return [];
    const max = hits[0].score || 1;
    const qv = this.embedder.embed(query);
    const rows = hits.map((h) => {
      const v = this.vectors.get(h.id);
      const cos = v ? Math.max(this.embedder.cosine(qv, v), 0) : 0;
      const present = qTokens.filter((t) => h.meta.terms.includes(t)).length;
      const coverage = present / qTokens.length;
      return { id: h.id, type: h.meta.type, refId: h.meta.id, meta: h.meta, bm25: h.score, cos, coverage, hybrid: 0.5 * (h.score / max) + 0.25 * cos + 0.25 * coverage };
    });
    return rows.sort((a, b) => b.hybrid - a.hybrid).slice(0, o.limit);
  }

  validSlug(value) {
    return categories[value] ? value : '';
  }

  analyzeItem(id) {
    const item = this.db.items.get(id);
    if (!item) return null;
    const source = this.db.sources.get(item.sourceId) || null;
    const text = item.title + '. ' + item.excerpt;
    const language = Tokenizer.detectLanguage(text);
    const entities = this.entities.extract(text, 14);
    const scope = this.entities.scope(text, entities);
    const cls = this.classifier.classify(text);
    let categorySlug = cls.slug;
    let confidence = cls.confidence;
    if (!categorySlug && source && this.validSlug(source.category)) { categorySlug = source.category; confidence = 0.3; }
    const summary = item.excerpt ? this.summarizer.summarize(item.excerpt, 2, item.title) : item.title;
    const keywords = this.summarizer.keywords(text, 8);
    const claim = this.claims.classify(text, source);
    const vector = this.embedder.embed(text);
    const analyzed = { ...item, language, entities, scope, categorySlug, categoryConfidence: confidence, summary, keywords, claimType: claim.type, vector, fingerprint: String(this.embedder.fingerprint(text)) };
    const since = Date.now() - 7 * 864e5;
    const candidates = this.db.items.snapshot().filter((c) => c.id !== id && ['analisado', 'duplicado', 'rascunho'].includes(c.status) && c.vector.length && new Date(c.publishedAt || c.fetchedAt).getTime() >= since);
    const best = this.detector.best(analyzed, candidates);
    let topic = null;
    let duplicateOf = '';
    let status = 'analisado';
    let evidence = [];
    if (best && best.result.same) {
      const lead = best.candidate;
      duplicateOf = lead.id;
      status = 'duplicado';
      evidence = best.result.evidence;
      topic = lead.topicId ? this.db.topics.get(lead.topicId) : null;
      if (!topic) {
        topic = this.db.topics.insert({ title: lead.title, itemIds: [lead.id], categorySlug: lead.categorySlug, scope: lead.scope, firstSeen: lead.publishedAt || lead.fetchedAt, lastSeen: lead.publishedAt || lead.fetchedAt });
        this.db.items.update(lead.id, { topicId: topic.id });
      }
      this.counters.duplicates++;
    } else {
      topic = this.db.topics.insert({ title: item.title, itemIds: [], categorySlug, scope, firstSeen: item.publishedAt || item.fetchedAt, lastSeen: item.publishedAt || item.fetchedAt });
    }
    const itemIds = [...new Set([...topic.itemIds, id])];
    const members = itemIds.map((i) => (i === id ? analyzed : this.db.items.peek(i))).filter(Boolean);
    const sourceCount = new Set(members.map((m) => m.sourceId)).size;
    analyzed.priority = this.scorer.score(analyzed, source, sourceCount);
    const lastSeen = members.map((m) => m.publishedAt || m.fetchedAt).sort().pop();
    const mergedEntities = [];
    const seen = new Set();
    for (const m of members) for (const e of m.entities || []) { const k = Tokenizer.normalize(e.text); if (!seen.has(k)) { seen.add(k); mergedEntities.push(e); } }
    const topicEvidence = evidence.length ? [...(topic.evidence || []), { itemId: id, evidence, score: best.result.score }].slice(-20) : topic.evidence;
    const lead = this.composer.central(members.map((m) => ({ ...m, reliability: ((this.db.sources.peek(m.sourceId) || {}).reliability) })));
    this.db.items.update(id, { language, entities, scope, categorySlug, categoryConfidence: confidence, summary, keywords, claimType: claim.type, vector, fingerprint: analyzed.fingerprint, priority: analyzed.priority, topicId: topic.id, duplicateOf, status, analysisError: '' });
    this.db.topics.update(topic.id, { itemIds, title: lead.title, categorySlug: categorySlug || topic.categorySlug, scope, lastSeen, sourceCount, priority: Math.max(analyzed.priority, topic.priority || 0), entities: mergedEntities.slice(0, 14), evidence: topicEvidence });
    this.indexItem({ ...analyzed, status });
    this.counters.analyzed++;
    this.bus.emit('ia:analisado', { itemId: id, topicId: topic.id, duplicate: status === 'duplicado', priority: analyzed.priority });
    return { itemId: id, topicId: topic.id, duplicate: status === 'duplicado', priority: analyzed.priority, category: categorySlug, score: best ? best.result.score : 0, evidence };
  }

  composeDraft(topicId) {
    const topic = this.db.topics.get(topicId);
    if (!topic) return null;
    if (topic.draftId && this.db.drafts.peek(topic.draftId)) return this.db.drafts.get(topic.draftId);
    const items = topic.itemIds.map((i) => this.db.items.get(i)).filter(Boolean);
    if (!items.length) return null;
    const sources = {};
    for (const s of this.db.sources.snapshot()) sources[s.id] = s;
    const names = this.categoryNames();
    const content = this.composer.compose(topic, items, sources, names[topic.categorySlug] || '', this.settings);
    const draft = this.db.drafts.insert({ topicId, content, engine: this.settings.get('ia.modelo', 'olho-ia-local') });
    this.db.topics.update(topicId, { status: 'com_rascunho', draftId: draft.id });
    for (const i of items) if (i.status !== 'duplicado') this.db.items.update(i.id, { status: 'rascunho' });
    this.counters.drafts++;
    this.bus.emit('ia:rascunho', { draftId: draft.id, topicId, title: content.headline });
    return draft;
  }

  computeTrends() {
    const since = Date.now() - 10 * 864e5;
    const items = this.db.items.snapshot().filter((i) => ['analisado', 'duplicado', 'rascunho'].includes(i.status) && new Date(i.publishedAt || i.fetchedAt).getTime() >= since);
    return this.trends.compute(items, this.settings.get('ia.janelaTendenciasHoras', 48), this.categoryNames());
  }

  learnFromArticle(article) {
    const category = this.db.categories.peek(article.categoryId);
    if (category && categories[category.slug]) this.classifier.learn(category.slug, article.title + '. ' + ContentFormatter.toPlain(article.body));
  }

  stats() {
    return { startedAt: this.startedAt, indexSize: this.index.size, vocabulary: this.classifier.vocab.size, trained: this.classifier.docs, ...this.counters };
  }
}

module.exports = OlhoIA;
