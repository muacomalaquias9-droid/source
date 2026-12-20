'use strict';
const Text = require('../core/Text');

class JobQueue {
  constructor(db, logger, bus) {
    this.db = db;
    this.logger = logger;
    this.bus = bus;
    this.lockMs = 5 * 60000;
  }

  enqueue(type, payload, options) {
    const o = options || {};
    if (o.dedupeKey && this.db.jobs.find((j) => j.dedupeKey === o.dedupeKey && ['pendente', 'a_correr'].includes(j.status)).length) return null;
    return this.db.jobs.insert({ type, payload: payload || {}, runAt: (o.runAt || new Date()).toISOString(), dedupeKey: o.dedupeKey || '', maxAttempts: o.maxAttempts || 4, origin: o.origin || 'agendador' });
  }

  claim(workerId) {
    const now = new Date().toISOString();
    const job = this.db.jobs.find({ status: 'pendente', runAt: { $lte: now } }, { sort: 'runAt', limit: 1 })[0];
    if (!job) return null;
    return this.db.jobs.update(job.id, { status: 'a_correr', lockedBy: workerId, lockedUntil: new Date(Date.now() + this.lockMs).toISOString(), startedAt: now, attempts: job.attempts + 1 });
  }

  complete(id, result) {
    this.db.jobs.update(id, { status: 'concluido', result: result || {}, error: '', lockedBy: '', lockedUntil: '', finishedAt: new Date().toISOString() });
  }

  fail(job, err) {
    const dead = job.attempts >= job.maxAttempts;
    const delay = Math.min(30 * 2 ** job.attempts, 3600) * 1000;
    const message = Text.truncate(err && err.message ? err.message : String(err), 400);
    this.db.jobs.update(job.id, { status: dead ? 'morto' : 'pendente', error: message, runAt: new Date(Date.now() + delay).toISOString(), lockedBy: '', lockedUntil: '', finishedAt: dead ? new Date().toISOString() : '' });
    this.logger.warn('fila', job.type + ' falhou (' + job.attempts + '/' + job.maxAttempts + '): ' + message);
    if (dead) this.bus.emit('job:falha', { type: job.type, error: message });
  }

  log(id, line) {
    const j = this.db.jobs.peek(id);
    if (j) this.db.jobs.update(id, { logs: [...j.logs, new Date().toISOString().slice(11, 19) + ' ' + Text.truncate(line, 200)].slice(-40) });
  }

  recoverStale() {
    const now = new Date().toISOString();
    let n = 0;
    for (const j of this.db.jobs.find({ status: 'a_correr', lockedUntil: { $lt: now } })) { this.db.jobs.update(j.id, { status: 'pendente', lockedBy: '', lockedUntil: '', error: 'bloqueio expirado; reposto na fila' }); n++; }
    return n;
  }

  retry(id) {
    const j = this.db.jobs.get(id);
    if (!j || !['falhou', 'morto'].includes(j.status)) return null;
    return this.db.jobs.update(id, { status: 'pendente', attempts: 0, runAt: new Date().toISOString(), error: '' });
  }

  retryAllFailed() {
    let n = 0;
    for (const j of this.db.jobs.find({ status: 'morto' })) { this.retry(j.id); n++; }
    return n;
  }

  stats() {
    const rows = this.db.jobs.snapshot();
    const c = (s) => rows.filter((j) => j.status === s).length;
    return { pending: c('pendente'), running: c('a_correr'), done: c('concluido'), dead: c('morto'), failed: c('falhou') };
  }

  list(query) {
    const page = this.db.jobs.page((j) => (!query.status || j.status === query.status) && (!query.type || j.type === query.type), { sort: '-createdAt', page: Number(query.page) || 1, limit: 25 });
    return { ...page, items: page.items.map((j) => ({ id: j.id, type: j.type, status: j.status, attempts: j.attempts, maxAttempts: j.maxAttempts, error: j.error, createdAt: j.createdAt, startedAt: j.startedAt, finishedAt: j.finishedAt, result: j.result, logs: j.logs })) };
  }

  prune() {
    const done = this.db.jobs.find({ status: 'concluido' }, { sort: '-createdAt' }).slice(400);
    for (const j of done) this.db.jobs.remove(j.id);
    return done.length;
  }
}

module.exports = JobQueue;
