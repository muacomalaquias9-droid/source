'use strict';

class ChatMessage {
  static collection = 'chats';
  static fields = {
    conversation: { type: 'string', required: true, index: true },
    userId: { type: 'string', default: '' },
    role: { type: 'string', enum: ['utilizador', 'ia'], required: true },
    text: { type: 'string', required: true, max: 12000, trim: false },
    lang: { type: 'string', max: 8, default: 'pt' },
    intent: { type: 'string', max: 40, default: '' },
    confidence: { type: 'number', default: 0 },
    refs: { type: 'array', default: [] },
    attachments: { type: 'array', default: [] },
    feedback: { type: 'number', default: 0 },
    answered: { type: 'boolean', default: true }
  };
}

module.exports = ChatMessage;
