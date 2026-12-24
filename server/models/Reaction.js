'use strict';

class Reaction {
  static collection = 'reactions';
  static types = ['gosto', 'amei', 'uau', 'apoio', 'triste'];
  static fields = {
    key: { type: 'string', required: true, unique: true },
    articleId: { type: 'string', required: true, index: true },
    type: { type: 'string', required: true, enum: Reaction.types }
  };
}

module.exports = Reaction;
