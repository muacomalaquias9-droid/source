'use strict';

class BaseController {
  constructor(s) {
    this.s = s;
  }

  ok(ctx, data, status) {
    ctx.json({ ok: true, ...(data || {}) }, status);
  }

  render(ctx, view, data, meta, status) {
    const page = this.s.pages.build(ctx, meta);
    ctx.html(this.s.views.render(view, { page, ...(data || {}) }, ctx.lang), status);
  }

  need(permission) {
    return this.s.authz.guard(permission);
  }

  get user() {
    return this.s.authz.user();
  }

  get staff() {
    return this.s.authz.staff();
  }

  key(ctx) {
    return ctx.rawQuery.split('&')[0];
  }

  page(ctx) {
    return Math.max(parseInt(ctx.query.p || ctx.query.page, 10) || 1, 1);
  }

  refreshCsrf(ctx, token) {
    ctx.cookies[this.s.sessions.sessionCookie] = token;
    return this.s.sessions.csrfToken(ctx);
  }
}

module.exports = BaseController;
