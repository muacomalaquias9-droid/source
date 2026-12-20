'use strict';

class Job {
  static collection = 'jobs';
  static fields = {
    type: { type: 'string', required: true, index: true },
    payload: { type: 'object', default: {} },
    status: { type: 'string', enum: ['pendente', 'a_correr', 'concluido', 'falhou', 'morto'], default: 'pendente', index: true },
    attempts: { type: 'number', default: 0 },
    maxAttempts: { type: 'number', default: 4 },
    runAt: { type: 'string', required: true },
    lockedBy: { type: 'string', default: '' },
    lockedUntil: { type: 'string', default: '' },
    dedupeKey: { type: 'string', max: 200, default: '', index: true },
    result: { type: 'object', default: {} },
    error: { type: 'string', max: 500, default: '' },
    logs: { type: 'array', default: [] },
    startedAt: { type: 'string', default: '' },
    finishedAt: { type: 'string', default: '' },
    origin: { type: 'string', max: 30, default: 'agendador' }
  };
}

module.exports = Job;
