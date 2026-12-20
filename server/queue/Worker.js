'use strict';
const crypto = require('node:crypto');

class Worker {
  constructor(queue, handlers, logger, concurrency) {
    this.queue = queue;
    this.handlers = new Map(handlers.map((h) => [h.type, h]));
    this.logger = logger;
    this.concurrency = concurrency || 2;
    this.id = 'w-' + crypto.randomBytes(3).toString('hex');
    this.running = 0;
    this.timer = null;
    this.paused = false;
    this.processed = 0;
  }

  start() {
    this.queue.recoverStale();
    this.timer = setInterval(() => this.tick(), 1000);
    this.timer.unref();
    this.logger.info('worker', 'trabalhador ' + this.id + ' iniciado');
  }

  stop() {
    clearInterval(this.timer);
  }

  tick() {
    if (this.paused) return;
    while (this.running < this.concurrency) {
      const job = this.queue.claim(this.id);
      if (!job) break;
      this.running++;
      this.execute(job).finally(() => { this.running--; });
    }
  }

  async execute(job) {
    const handler = this.handlers.get(job.type);
    if (!handler) { this.queue.fail({ ...job, attempts: job.maxAttempts }, new Error('tipo de tarefa desconhecido')); return; }
    try {
      const result = await handler.run({ job, log: (m) => this.queue.log(job.id, m) });
      this.queue.complete(job.id, result && typeof result === 'object' ? result : {});
      this.processed++;
    } catch (err) {
      this.queue.fail(job, err);
    }
  }

  async drain(budgetMs) {
    const until = Date.now() + budgetMs;
    let done = 0;
    while (Date.now() < until) {
      const job = this.queue.claim(this.id);
      if (!job) break;
      await this.execute(job);
      done++;
    }
    return done;
  }

  status() {
    return { id: this.id, running: this.running, paused: this.paused, processed: this.processed, concurrency: this.concurrency };
  }
}

module.exports = Worker;
