'use strict';

class Category {
  static collection = 'categories';
  static fields = {
    slug: { type: 'string', required: true, unique: true, max: 60, pattern: /^[a-z0-9-]+$/ },
    name: { type: 'string', required: true, max: 80 },
    description: { type: 'string', max: 300, default: '' },
    icon: { type: 'string', max: 40, default: 'olho' },
    color: { type: 'string', max: 20, default: '#0e7cff' },
    theme: { type: 'string', max: 30, default: 'rede' },
    order: { type: 'number', default: 0 },
    active: { type: 'boolean', default: true },
    translations: { type: 'object', default: {} }
  };
}

module.exports = Category;
