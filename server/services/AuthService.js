'use strict';
const { ValidationError, UnauthorizedError, ForbiddenError } = require('../core/Errors');
const Text = require('../core/Text');

class AuthService {
  constructor(deps) {
    Object.assign(this, deps);
    this.root = deps;
    this.colors = ['#0e7cff', '#12b5a6', '#f2a516', '#e5484d', '#7c5cff', '#2fa84f', '#d6409f'];
  }

  serialize(user, extended) {
    const out = { id: user.id, publicId: user.publicId, name: user.name, username: user.username, role: user.role, headline: user.headline, bio: user.bio, avatarColor: user.avatarColor, language: user.language, theme: user.theme, url: '/perfil=?' + user.publicId };
    if (extended) Object.assign(out, { email: user.email, prefs: user.prefs, mustChangePassword: user.mustChangePassword, createdAt: user.createdAt, lastLoginAt: user.lastLoginAt, permissions: this.authz.permissionsOf(user) });
    return out;
  }

  validateNewUser(input, errors) {
    const name = Text.clean(input.name, 80);
    const username = Text.clean(input.username, 30).toLowerCase();
    const email = Text.clean(input.email, 160).toLowerCase();
    if (name.length < 2) errors.name = 'indique o nome';
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) errors.username = '3 a 30 caracteres: letras minusculas, numeros, ponto, hifen ou sublinhado';
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) errors.email = 'e-mail invalido';
    if (this.db.users.byUnique('email', email)) errors.email = 'e-mail ja registado';
    if (this.db.users.byUnique('username', username)) errors.username = 'nome de utilizador ja existe';
    const policy = this.hasher.policy(input.password);
    if (policy.length) errors.password = policy.join('; ');
    return { name, username, email };
  }

  async create(input, role, extra) {
    const errors = {};
    const base = this.validateNewUser(input, errors);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    const passwordHash = await this.hasher.hash(input.password);
    const color = this.colors[parseInt(this.vault.sha256(base.username).slice(0, 4), 16) % this.colors.length];
    return this.db.users.insert({ ...base, passwordHash, role: role || 'leitor', publicId: this.ids.next('users', 'publicId', 6), avatarColor: color, passwordChangedAt: new Date().toISOString(), ...(extra || {}) });
  }

  async registerReader(ctx, input) {
    ctx.limit('registo', 5, 3600000);
    const name = Text.clean(input.name, 80);
    const email = Text.clean(input.email, 160).toLowerCase();
    const password = String(input.password || '');
    const errors = {};
    if (name.length < 2) errors.name = 'indique o seu nome';
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) errors.email = 'e-mail invalido';
    if (password.length < 10 || password.length > 128 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) errors.password = 'use pelo menos 10 caracteres, com letras e numeros';
    if (input.terms !== true && input.terms !== 'on') errors.terms = 'tem de aceitar os termos e a politica de privacidade';
    if (Object.keys(errors).length) throw new ValidationError(errors);
    const cred = this.adminCredentials();
    if ((cred && email === cred.email) || this.db.users.byUnique('email', email)) throw new ValidationError({ email: 'nao foi possivel criar conta com este e-mail' });
    const passwordHash = await this.hasher.hash(password);
    let username;
    do { username = 'leitor' + this.vault.token(8).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10); } while (username.length < 8 || this.db.users.byUnique('username', username));
    const color = this.colors[parseInt(this.vault.sha256(username).slice(0, 4), 16) % this.colors.length];
    const user = this.db.users.insert({ name, email, username, passwordHash, role: 'leitor', publicId: this.ids.next('users', 'publicId', 6), avatarColor: color, passwordChangedAt: new Date().toISOString() });
    this.sessions.destroy(ctx);
    this.sessions.create(ctx, user);
    return user;
  }

  async readerLogin(ctx, input) {
    ctx.limit('leitor', 12, 600000);
    const email = Text.clean(input.email, 160).toLowerCase();
    const user = this.db.users.byUnique('email', email);
    const eligible = !!user && user.role === 'leitor' && user.status === 'ativo';
    if (eligible && user.lockedUntil && new Date(user.lockedUntil) > new Date()) throw new ForbiddenError('Conta temporariamente bloqueada. Tente mais tarde.');
    const ok = eligible ? await this.hasher.verify(String(input.password || ''), user.passwordHash) : await this.hasher.dummy().then(() => false);
    if (!ok) {
      if (eligible) {
        const failed = user.failedLogins + 1;
        this.db.users.update(user.id, { failedLogins: failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : '' });
      }
      throw new UnauthorizedError('E-mail ou palavra-passe incorretos');
    }
    this.db.users.update(user.id, { failedLogins: 0, lockedUntil: '', lastLoginAt: new Date().toISOString() });
    this.sessions.destroy(ctx);
    this.sessions.create(ctx, user);
    return user;
  }

  async deleteReader(ctx, password) {
    ctx.limit('eliminar', 6, 600000);
    const user = this.db.users.get(ctx.user.id);
    if (!user || user.role !== 'leitor') throw new ForbiddenError('Esta conta nao pode ser eliminada aqui');
    if (!(await this.hasher.verify(String(password || ''), user.passwordHash))) throw new ValidationError({ password: 'palavra-passe incorreta' });
    for (const c of this.db.comments.find({ userId: user.id })) this.db.comments.remove(c.id);
    this.sessions.destroyAllFor(user.id);
    this.sessions.destroy(ctx);
    this.db.users.remove(user.id);
  }

  adminCredentials() {
    const email = String(this.config.get('ADMIN_EMAIL', '')).trim().toLowerCase();
    const password = String(this.config.get('ADMIN_SENHA', ''));
    return email && password ? { email, password } : null;
  }

  ensureAdmin(email) {
    let user = this.db.users.byUnique('email', email);
    if (!user) {
      user = this.db.users.insert({ publicId: this.ids.next('users', 'publicId', 6), email, name: 'Administrador', username: 'admin', passwordHash: '!', role: 'admin', headline: 'Administra\u00e7\u00e3o', avatarColor: '#0b2a4a' });
    } else if (user.role !== 'admin' || user.status !== 'ativo' || user.passwordHash !== '!') {
      user = this.db.users.update(user.id, { role: 'admin', status: 'ativo', passwordHash: '!' });
    }
    return user;
  }

  async login(ctx, input) {
    ctx.limit('login', 12, 600000);
    const cred = this.adminCredentials();
    const identifier = Text.clean(input.identifier, 160).toLowerCase();
    const password = String(input.password || '');
    const isOwner = !!cred && this.vault.safeEqual(this.vault.sha256(identifier), this.vault.sha256(cred.email));
    let user = null;
    if (isOwner) {
      const known = this.db.users.byUnique('email', cred.email);
      if (known && known.lockedUntil && new Date(known.lockedUntil) > new Date()) throw new ForbiddenError('Acesso temporariamente bloqueado por tentativas falhadas. Tente mais tarde.');
      const passOk = this.vault.safeEqual(this.vault.sha256(password), this.vault.sha256(cred.password));
      if (!passOk) {
        if (known) {
          const failed = known.failedLogins + 1;
          this.db.users.update(known.id, { failedLogins: failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : '' });
          this.audit.record({ ...ctx, user: known }, 'login.falha', known.id, { tentativas: failed }, failed >= 5 ? 'critico' : 'aviso');
        }
        throw new UnauthorizedError('Credenciais invalidas');
      }
      user = this.ensureAdmin(cred.email);
    } else {
      const member = this.db.users.byUnique('email', identifier);
      const eligible = member && ['admin', 'moderador'].includes(member.role) && member.passwordHash !== '!' && member.status === 'ativo';
      if (eligible && member.lockedUntil && new Date(member.lockedUntil) > new Date()) throw new ForbiddenError('Acesso temporariamente bloqueado por tentativas falhadas. Tente mais tarde.');
      const ok = eligible && await this.hasher.verify(password, member.passwordHash);
      if (!ok) {
        if (eligible) {
          const failed = member.failedLogins + 1;
          this.db.users.update(member.id, { failedLogins: failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60000).toISOString() : '' });
          this.audit.record({ ...ctx, user: member }, 'login.falha', member.id, { tentativas: failed }, 'aviso');
        } else this.audit.record(ctx, 'login.falha', identifier.slice(0, 40), {}, 'aviso');
        throw new UnauthorizedError('Credenciais invalidas');
      }
      user = member;
    }
    this.db.users.update(user.id, { failedLogins: 0, lockedUntil: '', lastLoginAt: new Date().toISOString() });
    this.sessions.destroy(ctx);
    this.sessions.create(ctx, user);
    this.audit.record({ ...ctx, user }, 'login.sucesso', user.id);
    try { if (this.root.backups && user.role === 'admin') await this.root.backups.ensureDaily(); } catch (e) { this.logger.error('backup', e.message); }
    return this.db.users.get(user.id);
  }

  logout(ctx) {
    if (ctx.user) this.audit.record(ctx, 'logout', ctx.user.id);
    this.sessions.destroy(ctx);
  }

  async changePassword(ctx, current, next) {
    ctx.limit('senha', 8, 600000);
    const user = this.db.users.get(ctx.user.id);
    if (!(await this.hasher.verify(current, user.passwordHash))) throw new ValidationError({ current: 'palavra-passe atual incorreta' });
    const policy = this.hasher.policy(next);
    if (policy.length) throw new ValidationError({ next: policy.join('; ') });
    this.db.users.update(user.id, { passwordHash: await this.hasher.hash(next), passwordChangedAt: new Date().toISOString(), mustChangePassword: false });
    this.sessions.destroyAllFor(user.id, ctx.session.id);
    this.audit.record(ctx, 'conta.senha', user.id, {}, 'aviso');
  }

  updateProfile(ctx, input) {
    const patch = {};
    if (input.name !== undefined) patch.name = Text.clean(input.name, 80);
    if (input.headline !== undefined) patch.headline = Text.clean(input.headline, 80);
    if (input.bio !== undefined) patch.bio = Text.multiline(input.bio, 400);
    if (input.language !== undefined && this.translations.codes().includes(input.language)) patch.language = input.language;
    if (input.theme !== undefined && ['escuro', 'claro', 'auto'].includes(input.theme)) patch.theme = input.theme;
    if (input.avatarColor !== undefined && /^#[0-9a-f]{6}$/i.test(input.avatarColor)) patch.avatarColor = input.avatarColor;
    if (input.prefs && typeof input.prefs === 'object') {
      const cur = ctx.user.prefs || {};
      patch.prefs = { notificacoes: input.prefs.notificacoes === undefined ? cur.notificacoes : !!input.prefs.notificacoes, perfilPublico: input.prefs.perfilPublico === undefined ? cur.perfilPublico : !!input.prefs.perfilPublico, mostrarEmail: input.prefs.mostrarEmail === undefined ? cur.mostrarEmail : !!input.prefs.mostrarEmail };
    }
    const user = this.db.users.update(ctx.user.id, patch);
    this.hub.publish('conta', { campo: Object.keys(patch) }, { type: 'utilizador', userId: user.id });
    return user;
  }

  sessionList(ctx) {
    return this.sessions.listFor(ctx.user.id).map((s) => ({ ...s, current: s.id === ctx.session.id }));
  }

  revoke(ctx, id) {
    const s = this.db.sessions.peek(id);
    if (s && s.userId === ctx.user.id) this.db.sessions.remove(id);
  }
}

module.exports = AuthService;
