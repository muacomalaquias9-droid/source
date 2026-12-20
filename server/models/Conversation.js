'use strict';

class Conversation {
  static collection = 'conversations';
  static fields = {
    key: { type: 'string', required: true, unique: true, max: 40 },
    userId: { type: 'string', default: '', index: true },
    title: { type: 'string', max: 80, default: 'Nova conversa' },
    messages: { type: 'number', default: 0 }
  };
}

module.exports = Conversation;
