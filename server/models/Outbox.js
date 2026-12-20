'use strict';

class Outbox {
  static collection = 'outbox';
  static fields = {
    kind: { type: 'string', enum: ['newsletter', 'confirmacao', 'sistema'], default: 'newsletter', index: true },
    newsletterId: { type: 'string', default: '', index: true },
    subscriberId: { type: 'string', default: '' },
    to: { type: 'string', required: true, max: 160 },
    subject: { type: 'string', required: true, max: 250 },
    html: { type: 'string', default: '' },
    text: { type: 'string', default: '' },
    status: { type: 'string', enum: ['fila', 'enviando', 'aceite', 'falha', 'sem_smtp'], default: 'fila', index: true },
    attempts: { type: 'number', default: 0 },
    lastError: { type: 'string', max: 300, default: '' },
    sentAt: { type: 'string', default: '' },
    messageId: { type: 'string', max: 200, default: '' },
    trackId: { type: 'string', required: true, unique: true },
    opens: { type: 'number', default: 0 },
    clicks: { type: 'number', default: 0 },
    openedAt: { type: 'string', default: '' }
  };
}

module.exports = Outbox;
