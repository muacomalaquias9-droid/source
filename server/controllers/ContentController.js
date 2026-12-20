'use strict';
const BaseController = require('./BaseController');
const Text = require('../core/Text');
const { NotFoundError } = require('../core/Errors');

class ContentController extends BaseController {
  register(r) {
    r.get('/api/i18n', (ctx) => this.ok(ctx, { lang: ctx.lang, dir: this.s.translations.dir(ctx.lang), strings: this.s.translations.bundle(ctx.lang) }));
    r.get('/api/artigos', (ctx) => this.list(ctx));
    r.get('/api/artigos/:pid/comentarios', (ctx) => this.comments(ctx));
    r.post('/api/artigos/:pid/comentarios', this.user, (ctx) => this.comment(ctx));
    r.post('/api/comentarios/:id/reaccao', this.user, (ctx) => this.ok(ctx, { comment: this.s.comments.react(ctx, ctx.params.id, ctx.body.emoji) }));
    r.delete('/api/comentarios/:id', this.user, (ctx) => { this.s.comments.remove(ctx, ctx.params.id); this.ok(ctx, {}); });
    r.post('/api/evento', (ctx) => { ctx.limit('evento', 240, 60000); this.s.analytics.record(ctx, ctx.body); this.ok(ctx, {}); });
    r.get('/api/pesquisa/sugestoes', (ctx) => this.suggest(ctx));
    r.post('/api/newsletter/subscrever', async (ctx) => this.ok(ctx, await this.s.newsletters.subscribe(ctx, ctx.body)));
    r.get('/api/utilizadores/mencoes', this.user, (ctx) => { ctx.limit('mencoes', 60, 60000); this.ok(ctx, { users: this.s.users.mentions(ctx.query.q) }); });
  }

  list(ctx) {
    const cat = ctx.query.categoria ? this.s.categories.bySlug(ctx.query.categoria, ctx.lang) : null;
    const sort = ctx.query.aba === 'mais-lidas' ? '-views,-publishedAt' : undefined;
    const res = this.s.articles.publicList({ categoryId: cat ? cat.id : '', scope: ['angola', 'africa', 'internacional'].includes(ctx.query.ambito) ? ctx.query.ambito : ctx.query.aba === 'angola' ? 'angola' : '', sort, page: this.page(ctx), limit: 10 }, ctx.lang);
    this.ok(ctx, { items: this.s.pages.cards(res.items, ctx.lang), page: res.page, pages: res.pages });
  }

  article(ctx) {
    const a = this.s.articles.byPublicId(ctx.params.pid, ctx.user);
    if (!a || a.status !== 'publicado') throw new NotFoundError();
    return a;
  }

  comments(ctx) {
    const a = this.article(ctx);
    this.ok(ctx, { items: this.s.comments.list(a.id, ctx.user, ctx.query.ordem), allowed: a.allowComments, moderated: this.s.settings.get('comentarios.moderacao', false) });
  }

  comment(ctx) {
    const a = this.article(ctx);
    const res = this.s.comments.create(ctx, a.id, ctx.body.text, ctx.body.parentId);
    this.ok(ctx, res, 201);
  }

  suggest(ctx) {
    ctx.limit('sugestoes', 60, 60000);
    const q = Text.clean(ctx.query.q, 80);
    if (q.length < 2) return this.ok(ctx, { items: [] });
    const hits = this.s.ia.retrieve(q, { types: ['a'], limit: 5 }).filter((h) => h.coverage >= 0.5);
    this.ok(ctx, { items: hits.map((h) => this.s.db.articles.peek(h.refId)).filter(Boolean).map((a) => ({ title: a.title, url: '/pagina=?' + a.publicId })) });
  }
}

module.exports = ContentController;
