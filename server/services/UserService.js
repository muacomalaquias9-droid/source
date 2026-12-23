'use strict';
const { NotFoundError, ValidationError, ForbiddenError } = require('../core/Errors');
const Text = require('../core/Text');
const User = require('../models/User');

class UserService {
  constructor(deps) {
    Object.assign(this, deps);
  }

  adminView(u) {
    return { id: u.id, publicId: u.publicId, name: u.name, username: u.username, email: u.email, role: u.role, status: u.status, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, articles: this.db.articles.count({ authorId: u.id }) };
  }

  list(query) {
    const q = Text.clean(query.q, 60).toLowerCase();
    const where = (u) => ['admin', 'moderador'].includes(u.role) && (!query.role || u.role === query.role) && (!q || u.name.toLowerCase().includes(q) || u.email.includes(q) || u.username.includes(q));
    const page = this.db.users.page(where, { sort: '-createdAt', page: Number(query.page) || 1, limit: 25 });
    return { ...page, items: page.items.map((u) => this.adminView(u)) };
  }

  ownerEmail() { return String(this.config.get('ADMIN_EMAIL', '')).trim().toLowerCase(); }

  async createStaff(ctx, input) {
    const role = input.role === 'admin' ? 'admin' : input.role === 'moderador' ? 'moderador' : '';
    if (!role) throw new ValidationError({ role: 'escolha moderador ou administrador' });
    const email = Text.clean(input.email, 160).toLowerCase();
    const local = (email.split('@')[0] || 'membro').replace(/[^a-z0-9._-]/g, '').slice(0, 22) || 'membro';
    let username = local.length < 3 ? local + 'xxx' : local;
    let n = 1;
    while (this.db.users.byUnique('username', username)) username = local.slice(0, 22) + (++n);
    const user = await this.auth.create({ name: Text.clean(input.name, 80) || local, username, email, password: input.password }, role, {});
    this.audit.record(ctx, 'equipa.convidar', user.id, { role }, 'aviso');
    return this.adminView(user);
  }

  async resetPassword(ctx, id, password) {
    const target = this.db.users.get(id);
    if (!target || target.passwordHash === '!') throw new NotFoundError();
    const policy = this.hasher.policy(password);
    if (policy.length) throw new ValidationError({ password: policy.join('; ') });
    this.db.users.update(id, { passwordHash: await this.hasher.hash(password), passwordChangedAt: new Date().toISOString(), failedLogins: 0, lockedUntil: '' });
    this.sessions.destroyAllFor(id);
    this.audit.record(ctx, 'equipa.senha', id, {}, 'aviso');
  }

  remove(ctx, id) {
    const target = this.db.users.get(id);
    if (!target) throw new NotFoundError();
    if (target.id === ctx.user.id || target.email === this.ownerEmail()) throw new ForbiddenError('Esta conta nao pode ser removida');
    this.sessions.destroyAllFor(id);
    this.db.users.remove(id);
    this.audit.record(ctx, 'equipa.remover', id, { email: target.email }, 'aviso');
  }

  update(ctx, id, input) {
    const target = this.db.users.get(id);
    if (!target) throw new NotFoundError();
    if (target.email === this.ownerEmail() || (target.id === ctx.user.id && (input.role || input.status))) throw new ForbiddenError('Esta conta nao pode ser alterada');
    const patch = {};
    if (input.role && ['admin', 'moderador'].includes(input.role)) patch.role = input.role;
    if (input.status && ['ativo', 'suspenso'].includes(input.status)) patch.status = input.status;
    const user = this.db.users.update(id, patch);
    if (patch.status === 'suspenso' || patch.role) this.sessions.destroyAllFor(id);
    this.audit.record(ctx, 'utilizador.alterar', id, patch, 'aviso');
    return this.adminView(user);
  }

  publicProfile(publicId, viewer) {
    const u = this.db.users.byUnique('publicId', String(publicId));
    if (!u || u.status !== 'ativo') return null;
    const own = viewer && viewer.id === u.id;
    if (!u.prefs.perfilPublico && !own) return null;
    const articles = this.db.articles.find({ authorId: u.id, status: 'publicado' }, { sort: '-publishedAt', limit: 12 });
    return { id: u.id, publicId: u.publicId, name: u.name, username: u.username, headline: u.headline, bio: u.bio, avatarColor: u.avatarColor, role: u.role, since: u.createdAt, email: u.prefs.mostrarEmail ? u.email : '', own, articles };
  }

  mentions(prefix) {
    const p = Text.clean(prefix, 30).toLowerCase();
    if (p.length < 2) return [];
    return this.db.users.find((u) => u.status === 'ativo' && (u.username.startsWith(p) || u.name.toLowerCase().includes(p)), { limit: 6 }).map((u) => ({ username: u.username, name: u.name, avatarColor: u.avatarColor, publicId: u.publicId }));
  }

  authors() {
    return this.db.users.find((u) => u.status === 'ativo' && u.role !== 'leitor').map((u) => ({ id: u.id, name: u.name }));
  }
}

module.exports = UserService;
