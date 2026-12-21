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
    const where = (u) => (!query.role || u.role === query.role) && (!q || u.name.toLowerCase().includes(q) || u.email.includes(q) || u.username.includes(q));
    const page = this.db.users.page(where, { sort: '-createdAt', page: Number(query.page) || 1, limit: 25 });
    return { ...page, items: page.items.map((u) => this.adminView(u)) };
  }

  async createStaff() {
    throw new ForbiddenError('Apenas existe a conta de administrador, definida nas variaveis de ambiente');
  }

  async createStaffLegacy(ctx, input) {
    if (!User.roles.includes(input.role) || input.role === 'admin' && ctx.user.role !== 'admin') throw new ValidationError({ role: 'funcao invalida' });
    const user = await this.auth.create(input, input.role, { mustChangePassword: true });
    this.audit.record(ctx, 'utilizador.criar', user.id, { role: user.role });
    return this.adminView(user);
  }

  update(ctx, id, input) {
    const target = this.db.users.get(id);
    if (!target) throw new NotFoundError();
    if (target.id === ctx.user.id && (input.role || input.status)) throw new ForbiddenError('Nao pode alterar a sua propria funcao ou estado');
    const patch = {};
    if (input.role && User.roles.includes(input.role)) patch.role = input.role;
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
