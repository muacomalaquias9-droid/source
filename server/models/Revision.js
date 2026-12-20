'use strict';

class Revision {
  static collection = 'revisions';
  static fields = {
    articleId: { type: 'string', required: true, index: true },
    version: { type: 'number', required: true },
    snapshot: { type: 'object', required: true },
    authorId: { type: 'string', default: '' },
    action: { type: 'string', max: 40, default: 'edicao' },
    note: { type: 'string', max: 300, default: '' }
  };
}

module.exports = Revision;
