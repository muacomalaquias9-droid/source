'use strict';

class Newsletter {
  static collection = 'newsletters';
  static statuses = ['rascunho', 'em_aprovacao', 'aprovada', 'agendada', 'a_enviar', 'enviada', 'falhou'];
  static fields = {
    edition: { type: 'number', required: true, unique: true },
    title: { type: 'string', required: true, max: 160 },
    intro: { type: 'string', max: 1200, default: '' },
    sections: { type: 'array', default: [] },
    analysisPick: { type: 'object', default: {} },
    status: { type: 'string', enum: Newsletter.statuses, default: 'rascunho', index: true },
    periodStart: { type: 'string', default: '' },
    periodEnd: { type: 'string', default: '' },
    scheduledAt: { type: 'string', default: '' },
    approvedBy: { type: 'string', default: '' },
    approvedAt: { type: 'string', default: '' },
    sentAt: { type: 'string', default: '' },
    origin: { type: 'string', enum: ['humano', 'ia'], default: 'ia' },
    recipients: { type: 'number', default: 0 }
  };
}

module.exports = Newsletter;
