'use strict';

class ApiKey {
  static collection = 'apikeys';
  static fields = {
    name: { type: 'string', required: true, max: 80 },
    prefix: { type: 'string', required: true, max: 20 },
    keyHash: { type: 'string', required: true, unique: true },
    active: { type: 'boolean', default: true },
    requests: { type: 'number', default: 0 },
    lastUsedAt: { type: 'string', default: '' },
    createdBy: { type: 'string', default: '' }
  };
}

module.exports = ApiKey;
