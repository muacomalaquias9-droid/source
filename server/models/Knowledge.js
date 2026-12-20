'use strict';

class Knowledge {
  static collection = 'knowledge';
  static fields = {
    title: { type: 'string', required: true, max: 140 },
    answer: { type: 'string', required: true, max: 2400 },
    keywords: { type: 'array', default: [] },
    categorySlug: { type: 'string', max: 60, default: '' },
    language: { type: 'string', max: 8, default: 'pt' },
    active: { type: 'boolean', default: true },
    hits: { type: 'number', default: 0 },
    author: { type: 'string', max: 60, default: 'equipa editorial' }
  };
}

module.exports = Knowledge;
