'use strict';

class Comment {
  static collection = 'comments';
  static fields = {
    articleId: { type: 'string', required: true, index: true },
    userId: { type: 'string', required: true, index: true },
    parentId: { type: 'string', default: '' },
    text: { type: 'string', required: true, min: 2, max: 1200 },
    mentions: { type: 'array', default: [] },
    status: { type: 'string', enum: ['pendente', 'aprovado', 'removido'], default: 'aprovado', index: true },
    reactions: { type: 'object', default: {} }
  };
}

module.exports = Comment;
