'use strict';
const { UnauthorizedError, NotFoundError, ValidationError } = require('../core/Errors');
const Text = require('../core/Text');

class ApiKeyService {
  constructor(deps) {
    Object.assign(this, deps);
  }

  view(k) {
    return { id: k.id, name: k.name, prefix: k.prefix, active: k.active, requests: k.requests, lastUsedAt: k.lastUsedAt, createdAt: k.createdAt };
  }

  list() {
    return this.db.apikeys.find({}, { sort: '-createdAt', limit: 100 }).map((k) => this.view(k));
  }

  create(ctx, name) {
    const clean = Text.clean(name, 80);
    if (clean.length < 2) throw new ValidationError({ name: 'indique um nome para a chave' });
    if (this.db.apikeys.count({}) >= 50) throw new ValidationError({ name: 'limite de 50 chaves atingido' });
    const key = 'olho_' + this.vault.token(24);
    const row = this.db.apikeys.insert({ name: clean, prefix: key.slice(0, 10), keyHash: this.vault.sha256(key), createdBy: ctx.user.id });
    this.audit.record(ctx, 'api.chave.criar', row.id, {}, 'aviso');
    return { item: this.view(row), key };
  }

  setActive(ctx, id, active) {
    const k = this.db.apikeys.get(id);
    if (!k) throw new NotFoundError();
    this.audit.record(ctx, active ? 'api.chave.ativar' : 'api.chave.revogar', id, {}, 'aviso');
    return this.view(this.db.apikeys.update(id, { active }));
  }

  remove(ctx, id) {
    if (!this.db.apikeys.get(id)) throw new NotFoundError();
    this.db.apikeys.remove(id);
    this.audit.record(ctx, 'api.chave.remover', id, {}, 'aviso');
  }

  authenticate(ctx) {
    const m = String(ctx.header('authorization') || '').match(/^Bearer\s+(olho_[A-Za-z0-9_-]{20,80})$/);
    if (!m) throw new UnauthorizedError('Envie a chave no cabecalho Authorization: Bearer olho_...');
    const k = this.db.apikeys.byUnique('keyHash', this.vault.sha256(m[1]));
    if (!k || !k.active) throw new UnauthorizedError('Chave de API invalida ou revogada');
    ctx.limit('api:' + k.id, 60, 60000);
    const now = Date.now();
    const patch = { requests: k.requests + 1 };
    if (!k.lastUsedAt || now - new Date(k.lastUsedAt).getTime() > 60000) patch.lastUsedAt = new Date(now).toISOString();
    this.db.apikeys.update(k.id, patch);
    return k;
  }
}

module.exports = ApiKeyService;
