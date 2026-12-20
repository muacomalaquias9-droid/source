'use strict';

class AuditEntry {
  static collection = 'audit';
  static fields = {
    actorId: { type: 'string', default: '', index: true },
    action: { type: 'string', required: true, max: 60, index: true },
    target: { type: 'string', max: 120, default: '' },
    ipHash: { type: 'string', max: 40, default: '' },
    level: { type: 'string', enum: ['info', 'aviso', 'critico'], default: 'info' },
    detail: { type: 'object', default: {} }
  };
}

module.exports = AuditEntry;
