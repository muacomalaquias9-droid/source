'use strict';

class CollectedItem {
  static collection = 'items';
  static fields = {
    sourceId: { type: 'string', required: true, index: true },
    urlHash: { type: 'string', required: true, unique: true },
    url: { type: 'string', required: true, max: 600 },
    title: { type: 'string', required: true, max: 300 },
    excerpt: { type: 'string', max: 420, default: '' },
    author: { type: 'string', max: 120, default: '' },
    publishedAt: { type: 'string', default: '' },
    fetchedAt: { type: 'string', required: true },
    language: { type: 'string', max: 8, default: 'pt' },
    categorySlug: { type: 'string', max: 60, default: '', index: true },
    categoryConfidence: { type: 'number', default: 0 },
    scope: { type: 'string', default: 'internacional' },
    entities: { type: 'array', default: [] },
    keywords: { type: 'array', default: [] },
    summary: { type: 'string', max: 700, default: '' },
    claimType: { type: 'string', default: 'nao_verificado' },
    priority: { type: 'number', default: 0 },
    fingerprint: { type: 'string', max: 40, default: '' },
    vector: { type: 'array', default: [] },
    topicId: { type: 'string', default: '', index: true },
    duplicateOf: { type: 'string', default: '' },
    status: { type: 'string', enum: ['novo', 'analisado', 'duplicado', 'rascunho', 'descartado', 'erro'], default: 'novo', index: true },
    analysisError: { type: 'string', max: 300, default: '' }
  };
}

module.exports = CollectedItem;
