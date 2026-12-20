'use strict';

class Scheduler {
  constructor(s) {
    this.s = s;
    this.timer = null;
    this.last = {};
  }

  start() {
    this.timer = setInterval(() => this.tick(), 30000);
    this.timer.unref();
    setTimeout(() => this.tick(), 3000).unref();
  }

  stop() {
    clearInterval(this.timer);
  }

  every(key, ms) {
    const now = Date.now();
    if (this.last[key] && now - this.last[key] < ms) return false;
    this.last[key] = now;
    return true;
  }

  tick() {
    const { queue, settings, sources, articles, newsletters, backups, db } = this.s;
    try {
      if (settings.get('ia.ativa', true)) {
        for (const src of sources.due()) queue.enqueue('source.sync', { sourceId: src.id }, { dedupeKey: 'sync:' + src.id, maxAttempts: 2 });
        for (const item of db.items.find({ status: 'novo' }, { limit: 50 })) queue.enqueue('item.analyze', { itemId: item.id }, { dedupeKey: 'analisar:' + item.id });
        if (this.every('tendencias', 15 * 60000)) queue.enqueue('trends.refresh', {}, { dedupeKey: 'tendencias' });
      }
      if (this.every('agendados', 20000)) queue.enqueue('articles.publish_due', {}, { dedupeKey: 'agendados' });
      if (this.every('newsletter', 5 * 60000)) {
        if (newsletters.shouldPrepare()) queue.enqueue('newsletter.prepare', {}, { dedupeKey: 'nl:prepare' });
        for (const n of newsletters.dueScheduled()) queue.enqueue('newsletter.dispatch', { newsletterId: n.id }, { dedupeKey: 'nl:dispatch:' + n.id });
      }
      if (this.every('emails', 60000) && db.outbox.count((o) => ['fila', 'sem_smtp'].includes(o.status)) && this.s.mail.configured()) queue.enqueue('email.flush', {}, { dedupeKey: 'email:flush' });
      if (this.every('backup', 10 * 60000) && backups.due()) queue.enqueue('backup.run', {}, { dedupeKey: 'backup' });
      if (this.every('limpeza', 6 * 36e5)) queue.enqueue('housekeeping', {}, { dedupeKey: 'limpeza' });
      queue.recoverStale();
    } catch (err) {
      this.s.logger.error('agendador', err.message);
    }
  }
}

module.exports = Scheduler;
