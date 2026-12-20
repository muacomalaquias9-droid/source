'use strict';

class Session {
  static collection = 'sessions';
  static fields = {
    tokenHash: { type: 'string', required: true, unique: true },
    userId: { type: 'string', required: true, index: true },
    csrf: { type: 'string', required: true },
    ipHash: { type: 'string', default: '' },
    agent: { type: 'string', max: 200, default: '' },
    expiresAt: { type: 'date', required: true },
    lastSeenAt: { type: 'date', required: true }
  };
}

module.exports = Session;
