'use strict';

class SessionManager {
  constructor(db, vault, config) {
    this.db = db;
    this.vault = vault;
    this.config = config;
    this.ttlMs = config.int('SESSAO_HORAS', 24 * 7) * 3600 * 1000;
    const prefix = config.secureCookies ? '__Host-' : '';
    this.sessionCookie = prefix + 'olho_sid';
    this.anonCookie = prefix + 'olho_anon';
  }

  create(ctx, user) {
    const token = this.vault.token(32);
    const now = new Date();
    this.db.sessions.insert({
      tokenHash: this.vault.sha256(token),
      userId: user.id,
      csrf: this.vault.token(16),
      ipHash: this.vault.sha256(ctx.ip).slice(0, 16),
      agent: String(ctx.req.headers['user-agent'] || '').slice(0, 200),
      expiresAt: new Date(now.getTime() + this.ttlMs).toISOString(),
      lastSeenAt: now.toISOString()
    });
    ctx.setCookie(this.sessionCookie, token, { maxAge: this.ttlMs / 1000, httpOnly: true, sameSite: 'Lax', secure: this.config.secureCookies });
    return token;
  }

  load(ctx) {
    const token = ctx.cookie(this.sessionCookie);
    if (!token || token.length > 80) return null;
    const session = this.db.sessions.byUnique('tokenHash', this.vault.sha256(token));
    if (!session) return null;
    if (new Date(session.expiresAt) < new Date()) { this.db.sessions.remove(session.id); return null; }
    const user = this.db.users.get(session.userId);
    const admin = String(this.config.get('ADMIN_EMAIL', '')).trim().toLowerCase();
    const owner = !!admin && user && user.email === admin;
    const member = !!user && ['admin', 'moderador', 'leitor'].includes(user.role) && user.passwordHash !== '!';
    if (!user || user.status !== 'ativo' || !(owner || member)) { this.db.sessions.remove(session.id); return null; }
    if (Date.now() - new Date(session.lastSeenAt).getTime() > 60000) this.db.sessions.update(session.id, { lastSeenAt: new Date().toISOString() });
    return { session, user };
  }

  destroy(ctx) {
    const token = ctx.cookie(this.sessionCookie);
    if (token) {
      const session = this.db.sessions.byUnique('tokenHash', this.vault.sha256(token));
      if (session) this.db.sessions.remove(session.id);
    }
    ctx.setCookie(this.sessionCookie, '', { maxAge: 0, httpOnly: true, sameSite: 'Lax', secure: this.config.secureCookies });
  }

  destroyAllFor(userId, exceptId) {
    for (const s of this.db.sessions.find({ userId })) if (s.id !== exceptId) this.db.sessions.remove(s.id);
  }

  listFor(userId) {
    return this.db.sessions.find({ userId }, { sort: '-lastSeenAt' }).map((s) => ({ id: s.id, agent: s.agent, lastSeenAt: s.lastSeenAt, createdAt: s.createdAt, expiresAt: s.expiresAt }));
  }

  identity(ctx) {
    let id = ctx.cookie(this.sessionCookie);
    if (id) return 's:' + this.vault.sha256(id);
    id = ctx.cookie(this.anonCookie);
    if (!id || id.length > 64) {
      id = this.vault.token(18);
      ctx.setCookie(this.anonCookie, id, { maxAge: 86400 * 30, httpOnly: true, sameSite: 'Lax', secure: this.config.secureCookies });
      ctx.freshAnon = id;
    }
    return 'a:' + this.vault.sha256(id);
  }

  csrfToken(ctx) {
    const identity = ctx.freshAnon ? 'a:' + this.vault.sha256(ctx.freshAnon) : this.identity(ctx);
    return this.vault.hmac('csrf:' + identity);
  }

  verifyCsrf(ctx) {
    const sent = String(ctx.req.headers['x-csrf-token'] || '');
    if (!sent) return false;
    return this.vault.safeEqual(this.csrfToken(ctx), sent);
  }

  cleanup() {
    const now = new Date().toISOString();
    let removed = 0;
    for (const s of this.db.sessions.find({ expiresAt: { $lt: now } })) { this.db.sessions.remove(s.id); removed++; }
    return removed;
  }
}

module.exports = SessionManager;
