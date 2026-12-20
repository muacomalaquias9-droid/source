'use strict';

class Draft {
  static collection = 'drafts';
  static fields = {
    topicId: { type: 'string', required: true, index: true },
    status: { type: 'string', enum: ['pendente', 'aprovado', 'rejeitado', 'convertido'], default: 'pendente', index: true },
    content: { type: 'object', required: true },
    engine: { type: 'string', max: 60, default: 'olho-ia-local' },
    reviewerId: { type: 'string', default: '' },
    reviewNote: { type: 'string', max: 500, default: '' },
    articleId: { type: 'string', default: '' }
  };
}

module.exports = Draft;
