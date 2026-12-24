'use strict';
const BaseController = require('./BaseController');
const Text = require('../core/Text');
const { NotFoundError } = require('../core/Errors');

class ReaderController extends BaseController {
  register(r) {
    r.get('/entrar', (ctx) => this.gate(ctx));
    r.get('/conta', (ctx) => this.account(ctx));
    r.get('/perfil=', (ctx) => this.profile(ctx));
    r.post('/api/leitor/registar', async (ctx) => this.ok(ctx, { user: this.brief(await this.s.auth.registerReader(ctx, ctx.body)) }, 201));
    r.post('/api/leitor/entrar', async (ctx) => this.ok(ctx, { user: this.brief(await this.s.auth.readerLogin(ctx, ctx.body)) }));
    r.post('/api/leitor/sair', (ctx) => { this.s.auth.logout(ctx); this.ok(ctx, {}); });
    r.post('/api/leitor/perfil', this.user, (ctx) => this.ok(ctx, { user: this.brief(this.s.auth.updateProfile(ctx, ctx.body)) }));
    r.post('/api/leitor/senha', this.user, async (ctx) => { await this.s.auth.changePassword(ctx, ctx.body.current, ctx.body.next); this.ok(ctx, {}); });
    r.post('/api/leitor/eliminar', this.user, async (ctx) => { await this.s.auth.deleteReader(ctx, ctx.body.password); this.ok(ctx, {}); });
    r.get('/api/artigos/:pid/social', (ctx) => this.social(ctx));
    r.post('/api/artigos/:pid/reaccao', (ctx) => { const a = this.article(ctx); this.ok(ctx, this.s.social.react(ctx, a, ctx.body.type)); });
  }

  brief(user) {
    return { publicId: user.publicId, name: user.name };
  }

  article(ctx) {
    const a = this.s.articles.byPublicId(ctx.params.pid, ctx.user);
    if (!a || a.status !== 'publicado') throw new NotFoundError();
    return a;
  }

  social(ctx) {
    ctx.limit('social', 600, 600000);
    const a = this.article(ctx);
    const moderator = !!ctx.user && this.s.authz.can(ctx.user, 'comentarios.moderar');
    const comments = this.s.comments.list(a.id, ctx.user).slice(0, 100).map((c) => ({ id: c.id, text: c.text, createdAt: c.createdAt, author: { name: c.author.name, url: c.author.url, color: c.author.avatarColor }, removable: c.mine || moderator }));
    this.ok(ctx, { ...this.s.social.state(ctx, a), comments, allowed: a.allowComments });
  }

  gate(ctx) {
    if (ctx.user) return ctx.redirect('/conta');
    this.render(ctx, 'leitor-entrar', {}, { title: 'Entrar ou criar conta', noindex: true });
  }

  account(ctx) {
    if (!ctx.user) return ctx.redirect('/entrar');
    const u = ctx.user;
    const mine = this.s.db.comments.find({ userId: u.id, status: { $ne: 'removido' } }, { sort: '-createdAt', limit: 20 }).map((c) => this.activity(c)).filter(Boolean);
    this.render(ctx, 'conta', { me: { name: u.name, email: u.email, bio: u.bio, url: '/perfil=?' + u.publicId, initial: u.name.charAt(0).toUpperCase() }, reader: u.role === 'leitor', activity: mine, hasActivity: mine.length > 0 }, { title: 'A minha conta', noindex: true });
  }

  activity(comment) {
    const a = this.s.db.articles.peek(comment.articleId);
    if (!a || a.status !== 'publicado') return null;
    return { text: comment.text, title: a.title, url: '/pagina=?' + a.publicId, date: Text.formatDate(comment.createdAt, 'pt') };
  }

  profile(ctx) {
    const found = this.s.users.publicProfile(this.key(ctx).replace(/\D/g, ''), ctx.user);
    if (!found) throw new NotFoundError();
    const comments = this.s.db.comments.find({ userId: found.id, status: 'aprovado' }, { sort: '-createdAt', limit: 12 }).map((c) => this.activity(c)).filter(Boolean);
    this.render(ctx, 'perfil', { who: { name: found.name, bio: found.bio, initial: found.name.charAt(0).toUpperCase(), since: Text.formatDate(found.since, ctx.lang), own: found.own }, activity: comments, hasActivity: comments.length > 0 }, { title: found.name, noindex: true });
  }
}

module.exports = ReaderController;
