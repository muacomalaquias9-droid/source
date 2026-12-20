'use strict';

class Setting {
  static collection = 'settings';
  static fields = {
    key: { type: 'string', required: true, unique: true, max: 80 },
    value: { type: 'object', default: { v: null } },
    secret: { type: 'boolean', default: false },
    group: { type: 'string', max: 40, default: 'geral' },
    label: { type: 'string', max: 120, default: '' }
  };
}

module.exports = Setting;
