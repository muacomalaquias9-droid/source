'use strict';

class Source {
  static collection = 'sources';
  static types = ['rss', 'atom', 'api', 'newsroom'];
  static reliabilities = ['alta', 'media', 'baixa', 'nao_avaliada'];
  static fields = {
    name: { type: 'string', required: true, max: 100 },
    url: { type: 'string', required: true, max: 300 },
    feedUrl: { type: 'string', max: 400, default: '' },
    country: { type: 'string', max: 40, default: '' },
    language: { type: 'string', max: 8, default: 'pt' },
    category: { type: 'string', max: 60, default: '' },
    type: { type: 'string', enum: Source.types, default: 'rss' },
    reliability: { type: 'string', enum: Source.reliabilities, default: 'nao_avaliada' },
    intervalMinutes: { type: 'number', min: 5, max: 10080, default: 60 },
    active: { type: 'boolean', default: false },
    status: { type: 'string', enum: ['nunca', 'ok', 'falha', 'pausada'], default: 'nunca' },
    lastSyncAt: { type: 'string', default: '' },
    lastAttemptAt: { type: 'string', default: '' },
    lastError: { type: 'string', max: 400, default: '' },
    lastItemCount: { type: 'number', default: 0 },
    totalCollected: { type: 'number', default: 0 },
    consecutiveFailures: { type: 'number', default: 0 },
    etag: { type: 'string', max: 200, default: '' },
    lastModified: { type: 'string', max: 100, default: '' },
    authHeaderEnc: { type: 'string', max: 800, default: '' },
    notes: { type: 'string', max: 300, default: '' }
  };
}

module.exports = Source;
