'use strict';

class Topic {
  static collection = 'topics';
  static fields = {
    title: { type: 'string', required: true, max: 300 },
    itemIds: { type: 'array', default: [] },
    categorySlug: { type: 'string', default: '' },
    scope: { type: 'string', default: 'internacional' },
    firstSeen: { type: 'string', required: true },
    lastSeen: { type: 'string', required: true },
    sourceCount: { type: 'number', default: 1 },
    priority: { type: 'number', default: 0 },
    evidence: { type: 'array', default: [] },
    entities: { type: 'array', default: [] },
    status: { type: 'string', enum: ['aberto', 'com_rascunho', 'publicado', 'ignorado'], default: 'aberto', index: true },
    draftId: { type: 'string', default: '' }
  };
}

module.exports = Topic;
