'use strict';

class Translation {
  static collection = 'translations';
  static fields = {
    ref: { type: 'string', required: true, unique: true, max: 140 },
    lang: { type: 'string', required: true, max: 8, index: true },
    key: { type: 'string', required: true, max: 120 },
    value: { type: 'string', required: true, max: 600, trim: false }
  };
}

module.exports = Translation;
