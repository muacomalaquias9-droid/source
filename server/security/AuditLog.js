'use strict';

class AuditLog {
  constructor(db, vault) {
    this.db = db;
    this.vault = vault;
  }

  record(ctx, action, target, detail, level) {
    const actor = ctx && ctx.user ? ctx.user.id : '';
    const ip = ctx && ctx.ip ? this.vault.sha256(ctx.ip).slice(0, 16) : '';
    return this.db.audit.insert({ actorId: actor, action, target: target || '', ipHash: ip, level: level || 'info', detail: detail || {} });
  }

  recent(limit, filter) {
    return this.db.audit.find(filter || {}, { sort: '-createdAt', limit: limit || 100 });
  }
}

module.exports = AuditLog;
