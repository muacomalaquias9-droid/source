'use strict';
const BaseController = require('./BaseController');
const { NotFoundError } = require('../core/Errors');

class NewsletterAdminController extends BaseController {
  register(r) {
    const s = this.s;
    const view = this.need('newsletter.ver');
    const approve = this.need('newsletter.aprovar');
    r.get('/api/admin/newsletter', view, (ctx) => this.ok(ctx, { items: s.db.newsletters.find({}, { sort: '-createdAt', limit: 50 }), counts: s.newsletters.subscriberCounts(), smtp: s.mail.status ? s.mail.status() : { configured: s.mail.configured ? s.mail.configured() : false } }));
    r.get('/api/admin/newsletter/subscritores', view, (ctx) => this.ok(ctx, s.newsletters.subscribers(ctx.query)));
    r.post('/api/admin/newsletter/preparar', approve, (ctx) => { const n = s.newsletters.prepare(); if (!n) return this.ok(ctx, { item: null, message: 'sem artigos suficientes' }); this.ok(ctx, { item: n }, 201); });
    r.get('/api/admin/newsletter/:id', view, (ctx) => { const n = s.db.newsletters.peek(ctx.params.id); if (!n) throw new NotFoundError(); this.ok(ctx, { item: n, outbox: s.db.outbox.count({ newsletterId: n.id }) }); });
    r.get('/api/admin/newsletter/:id/pre-visualizar', view, (ctx) => this.ok(ctx, { html: s.newsletters.preview(ctx.params.id) }));
    r.put('/api/admin/newsletter/:id', approve, (ctx) => this.ok(ctx, { item: s.newsletters.update(ctx, ctx.params.id, ctx.body) }));
    r.post('/api/admin/newsletter/:id/acao', approve, (ctx) => this.ok(ctx, { item: s.newsletters.transition(ctx, ctx.params.id, ctx.body.action, ctx.body) }));
    r.get('/api/admin/newsletter/:id/estatisticas', view, (ctx) => this.ok(ctx, { stats: this.stats(ctx.params.id) }));
  }

  stats(id) {
    const rows = this.s.db.outbox.find({ newsletterId: id });
    const by = (st) => rows.filter((x) => x.status === st).length;
    return { total: rows.length, enviados: by('enviado'), pendentes: by('pendente'), sem_smtp: by('sem_smtp'), falhados: by('falhado'), aberturas: rows.filter((x) => x.openedAt).length, cliques: rows.reduce((n, x) => n + (x.clicks || 0), 0) };
  }
}

module.exports = NewsletterAdminController;
