'use strict';

class Notification {
  static collection = 'notifications';
  static fields = {
    userId: { type: 'string', default: '', index: true },
    audience: { type: 'string', enum: ['utilizador', 'equipa', 'publico'], default: 'equipa' },
    kind: { type: 'string', max: 40, default: 'info' },
    title: { type: 'string', required: true, max: 160 },
    body: { type: 'string', max: 400, default: '' },
    link: { type: 'string', max: 300, default: '' },
    readBy: { type: 'array', default: [] }
  };
}

module.exports = Notification;
