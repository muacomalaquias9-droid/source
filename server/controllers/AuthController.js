'use strict';
const BaseController = require('./BaseController');

class AuthController extends BaseController {
  register(r) {
    r.get('/api/sessao', (ctx) => this.session(ctx));
    r.post('/api/auth/entrar', async (ctx) => {
      const user = await this.s.auth.login(ctx, ctx.body);
      this.ok(ctx, { user: this.s.auth.serialize(user, true) });
    });
    r.post('/api/auth/registar', async (ctx) => {
      const user = await this.s.auth.register(ctx, ctx.body);
      this.ok(ctx, { user: this.s.auth.serialize(user, true) }, 201);
    });
    r.post('/api/auth/sair', (ctx) => { this.s.auth.logout(ctx); this.ok(ctx, {}); });
    r.get('/api/conta', this.user, (ctx) => this.ok(ctx, { user: this.s.auth.serialize(ctx.user, true), url: this.s.config.siteUrl + '/perfil=?' + ctx.user.publicId }));
    r.patch('/api/conta', this.user, (ctx) => { const u = this.s.auth.updateProfile(ctx, ctx.body); this.ok(ctx, { user: this.s.auth.serialize(u, true) }); });
    r.post('/api/conta/senha', this.user, async (ctx) => { await this.s.auth.changePassword(ctx, ctx.body.current, ctx.body.next); this.ok(ctx, {}); });
    r.get('/api/conta/sessoes', this.user, (ctx) => this.ok(ctx, { sessions: this.s.auth.sessionList(ctx) }));
    r.delete('/api/conta/sessoes/:id', this.user, (ctx) => { this.s.auth.revoke(ctx, ctx.params.id); this.ok(ctx, {}); });
    r.get('/api/notificacoes', this.user, (ctx) => this.ok(ctx, { items: this.s.notifications.listFor(ctx.user), unread: this.s.notifications.unread(ctx.user) }));
    r.post('/api/notificacoes/lidas', this.user, (ctx) => { this.s.notifications.markAllRead(ctx.user); this.ok(ctx, {}); });
  }

  session(ctx) {
    this.ok(ctx, { csrf: this.s.sessions.csrfToken(ctx), user: ctx.user ? this.s.auth.serialize(ctx.user, true) : null, lang: ctx.lang, dir: this.s.translations.dir(ctx.lang), languages: this.s.translations.languages(), unread: ctx.user ? this.s.notifications.unread(ctx.user) : 0 });
  }
}

module.exports = AuthController;
