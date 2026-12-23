'use strict';
const BaseController = require('./BaseController');
const { NotFoundError } = require('../core/Errors');
const ContentFormatter = require('../core/ContentFormatter');

class NewsroomController extends BaseController {
  register(r) {
    const a = this.s.articles;
    const write = this.need('artigos.escrever');
    r.post('/api/admin/artigos/previa', write, (ctx) => this.preview(ctx));
    r.get('/api/admin/artigos', this.need('redacao.ver'), (ctx) => this.ok(ctx, a.adminList({ ...ctx.query, user: ctx.user })));
    r.post('/api/admin/artigos', write, (ctx) => this.ok(ctx, { item: a.detail(a.create(ctx, ctx.body).id) }, 201));
    r.get('/api/admin/artigos/:id', this.need('redacao.ver'), (ctx) => { const d = a.detail(ctx.params.id); if (!d) throw new NotFoundError(); this.ok(ctx, { item: d }); });
    r.put('/api/admin/artigos/:id', write, (ctx) => this.ok(ctx, { item: a.detail(a.update(ctx, ctx.params.id, ctx.body).id) }));
    r.post('/api/admin/artigos/:id/acao', write, (ctx) => { const x = a.transition(ctx, ctx.params.id, ctx.body.action, ctx.body); this.ok(ctx, { item: a.detail(x.id) }); });
    r.delete('/api/admin/artigos/:id', write, (ctx) => { a.remove(ctx, ctx.params.id); this.ok(ctx, {}); });
    r.get('/api/admin/artigos/:id/historico', this.need('redacao.ver'), (ctx) => this.ok(ctx, { items: a.history(ctx.params.id) }));
    r.get('/api/admin/artigos/:id/diff', this.need('redacao.ver'), (ctx) => this.ok(ctx, { diff: a.diff(ctx.params.id, ctx.query.de, ctx.query.para) }));
    r.get('/api/admin/autores', this.need('redacao.ver'), (ctx) => this.ok(ctx, { items: this.s.users.authors() }));
  }

  preview(ctx) {
    const s = this.s;
    const p = s.pages.decorate(s.articles.preview(ctx, ctx.body || {}, ctx.lang), ctx.lang);
    const version = (require('../core/StaticServer').current || {}).version || '0';
    const bodyHtml = ContentFormatter.toHtml(p.body, s.articles.mediaResolver());
    const small = { ...p, summary: p.summary || p.subtitle };
    const cards = [{ ...small, big: true }, { ...small, big: false }];
    const feed = s.views.render('previa', { mode: 'feed', version, cards, a: p, bodyHtml }, ctx.lang);
    const article = s.views.render('previa', { mode: 'article', version, cards, a: p, bodyHtml }, ctx.lang);
    this.ok(ctx, { feed, article });
  }
}

module.exports = NewsroomController;
