'use strict';
const BaseController = require('./BaseController');
const { NotFoundError } = require('../core/Errors');

class NewsroomController extends BaseController {
  register(r) {
    const a = this.s.articles;
    const write = this.need('artigos.escrever');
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
}

module.exports = NewsroomController;
