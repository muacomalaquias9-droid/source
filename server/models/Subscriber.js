'use strict';

class Subscriber {
  static collection = 'subscribers';
  static fields = {
    email: { type: 'string', required: true, unique: true, max: 160, pattern: /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/ },
    name: { type: 'string', max: 80, default: '' },
    topics: { type: 'array', default: [] },
    status: { type: 'string', enum: ['pendente', 'ativo', 'cancelado', 'invalido'], default: 'pendente', index: true },
    confirmHash: { type: 'string', default: '' },
    confirmExpires: { type: 'string', default: '' },
    unsubToken: { type: 'string', required: true, unique: true },
    consent: { type: 'boolean', default: false },
    consentAt: { type: 'string', default: '' },
    consentIpHash: { type: 'string', default: '' },
    confirmedAt: { type: 'string', default: '' },
    unsubscribedAt: { type: 'string', default: '' },
    language: { type: 'string', max: 8, default: 'pt' },
    lastSentAt: { type: 'string', default: '' },
    failures: { type: 'number', default: 0 }
  };
}

module.exports = Subscriber;
