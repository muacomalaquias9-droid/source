'use strict';
const BaseController = require('./BaseController');
const Text = require('../core/Text');
const { NotFoundError, ValidationError } = require('../core/Errors');

class AiAdminController extends BaseController {
  register(r) {
    const s = this.s;
    const view = this.need('ia.ver');
    const review = this.need('ia.rever');
    const config = this.need('ia.configurar');

    r.get('/api/admin/ia', view, (ctx) => this.ok(ctx, { stats: s.ia.stats(), jobs: s.queue.stats(), monitoring: s.settings.get('ia.ativa', true), settings: this.settings() }));
    r.get('/api/admin/ia/rascunhos', view, (ctx) => this.ok(ctx, { items: s.db.drafts.find(ctx.query.estado ? { status: ctx.query.estado } : {}, { sort: '-createdAt', limit: 100 }).map((d) => this.draft(d)) }));
    r.post('/api/admin/ia/rascunhos/:id/aprovar', review, (ctx) => { const d = this.one(s.db.drafts, ctx.params.id); s.db.drafts.update(d.id, { status: 'aprovado', reviewerId: ctx.user.id, reviewNote: Text.clean(ctx.body.note, 500) }); s.audit.record(ctx, 'ia.rascunho.aprovar', d.id); this.ok(ctx, {}); });
    r.post('/api/admin/ia/rascunhos/:id/rejeitar', review, (ctx) => { const d = this.one(s.db.drafts, ctx.params.id); s.db.drafts.update(d.id, { status: 'rejeitado', reviewerId: ctx.user.id, reviewNote: Text.clean(ctx.body.note, 500) }); if (d.topicId) { const t = s.db.topics.peek(d.topicId); if (t) s.db.topics.update(t.id, { status: 'aberto', draftId: '' }); } s.audit.record(ctx, 'ia.rascunho.rejeitar', d.id); this.ok(ctx, {}); });
    r.post('/api/admin/ia/rascunhos/:id/converter', this.need('artigos.escrever'), (ctx) => { const a = s.articles.fromDraft(ctx, ctx.params.id); this.ok(ctx, { id: a.id, publicId: a.publicId }, 201); });
    r.get('/api/admin/ia/topicos', view, (ctx) => this.ok(ctx, { items: s.db.topics.find(ctx.query.estado ? { status: ctx.query.estado } : {}, { sort: '-priority', limit: 100 }) }));
    r.post('/api/admin/ia/topicos/:id/rascunho', review, (ctx) => { const j = s.queue.enqueue('draft.generate', { topicId: ctx.params.id }); this.ok(ctx, { job: j.id }, 202); });
    r.post('/api/admin/ia/topicos/:id/ignorar', review, (ctx) => { const t = this.one(s.db.topics, ctx.params.id); s.db.topics.update(t.id, { status: 'ignorado' }); this.ok(ctx, {}); });
    r.get('/api/admin/ia/tendencias', view, (ctx) => this.ok(ctx, { items: s.ia.computeTrends(), note: 'atividade observada nas fontes monitorizadas' }));
    r.get('/api/admin/ia/itens', view, (ctx) => this.ok(ctx, { items: s.db.items.find(ctx.query.fonte ? { sourceId: ctx.query.fonte } : {}, { sort: '-createdAt', limit: 100 }).map((i) => ({ id: i.id, title: i.title, url: i.url, sourceId: i.sourceId, priority: i.priority, category: i.categorySlug, publishedAt: i.publishedAt, duplicateOf: i.duplicateOf, claims: i.claims })) }));
    r.get('/api/admin/ia/tarefas', view, (ctx) => this.ok(ctx, { stats: s.queue.stats(), items: s.queue.list(ctx.query) }));
    r.post('/api/admin/ia/tarefas/:id/repetir', config, (ctx) => { s.queue.retry(ctx.params.id); this.ok(ctx, {}); });
    r.post('/api/admin/ia/tarefas/repetir-todas', config, (ctx) => this.ok(ctx, { count: s.queue.retryAllFailed() }));
    r.put('/api/admin/ia/monitorizacao', config, (ctx) => { s.settings.set('ia.ativa', !!ctx.body.ativo); s.audit.record(ctx, 'ia.monitorizacao', ctx.body.ativo ? 'ligar' : 'pausar'); this.ok(ctx, { monitoring: !!ctx.body.ativo }); });
    r.post('/api/admin/ia/sincronizar', review, (ctx) => { const jobs = s.db.sources.find({ active: true }).map((x) => s.queue.enqueue('source.sync', { sourceId: x.id }).id); this.ok(ctx, { jobs: jobs.length }, 202); });
    r.post('/api/admin/ia/reindexar', config, (ctx) => { s.ia.rebuildIndex(); this.ok(ctx, { stats: s.ia.stats() }); });

    r.get('/api/admin/ia/conhecimento', view, (ctx) => this.ok(ctx, { items: s.db.knowledge.find({}, { sort: '-updatedAt', limit: 300 }) }));
    r.post('/api/admin/ia/conhecimento', config, (ctx) => this.ok(ctx, { item: this.saveKnowledge(ctx, null) }, 201));
    r.put('/api/admin/ia/conhecimento/:id', config, (ctx) => this.ok(ctx, { item: this.saveKnowledge(ctx, ctx.params.id) }));
    r.delete('/api/admin/ia/conhecimento/:id', config, (ctx) => { this.one(s.db.knowledge, ctx.params.id); s.db.knowledge.remove(ctx.params.id); s.ia.unindex('k:' + ctx.params.id); s.audit.record(ctx, 'ia.conhecimento.remover', ctx.params.id); this.ok(ctx, {}); });
    r.get('/api/admin/ia/sem-resposta', view, (ctx) => this.ok(ctx, { items: s.db.chats.find({ role: 'ia', answered: false }, { sort: '-createdAt', limit: 100 }).map((m) => ({ id: m.id, at: m.createdAt, question: this.question(m) })) }));
  }

  settings() {
    const keys = ['ia.ativa', 'ia.pesquisaWeb', 'ia.modelo', 'ia.limiarDuplicado', 'ia.rascunhosAutomaticos'];
    return Object.fromEntries(keys.map((k) => [k, this.s.settings.get(k)]));
  }

  one(col, id) {
    const d = col.peek(id);
    if (!d) throw new NotFoundError();
    return d;
  }

  draft(d) {
    const topic = this.s.db.topics.peek(d.topicId);
    return { id: d.id, status: d.status, content: d.content, engine: d.engine, reviewNote: d.reviewNote, articleId: d.articleId, createdAt: d.createdAt, topic: topic ? topic.title : '' };
  }

  question(m) {
    const all = this.s.db.chats.find({ conversation: m.conversation, role: 'utilizador' }, { sort: 'createdAt' });
    const before = all.filter((x) => x.createdAt <= m.createdAt).pop();
    return before ? before.text : '';
  }

  saveKnowledge(ctx, id) {
    const b = ctx.body;
    const kw = Array.isArray(b.keywords) ? b.keywords : String(b.keywords || '').split(/[,\s]+/);
    const data = { title: Text.clean(b.title, 140), answer: Text.multiline(b.answer !== undefined ? b.answer : b.body, 2400), language: Text.clean(b.language || b.lang || 'pt', 5), keywords: kw.map((t) => Text.clean(t, 40).toLowerCase()).filter(Boolean).slice(0, 12) };
    if (!data.title || !data.answer) throw new ValidationError({ message: 'pergunta/titulo e resposta obrigatorios' });
    const row = id ? this.s.db.knowledge.update(id, data) : this.s.db.knowledge.insert(data);
    this.s.ia.indexKnowledge(row);
    this.s.audit.record(ctx, id ? 'ia.conhecimento.editar' : 'ia.conhecimento.criar', row.id);
    return row;
  }
}

module.exports = AiAdminController;
