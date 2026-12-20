'use strict';

class Attachment {
  static collection = 'attachments';
  static fields = {
    conversation: { type: 'string', default: '', index: true },
    messageId: { type: 'string', default: '' },
    userId: { type: 'string', default: '' },
    name: { type: 'string', required: true, max: 140 },
    kind: { type: 'string', enum: ['imagem', 'documento', 'binario'], default: 'documento' },
    mime: { type: 'string', max: 80, default: '' },
    bytes: { type: 'number', default: 0 },
    text: { type: 'string', max: 120000, default: '', trim: false },
    storedName: { type: 'string', max: 80, default: '' }
  };
}

module.exports = Attachment;
