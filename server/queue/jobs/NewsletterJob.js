'use strict';

class NewsletterPrepareJob {
  constructor(s) { this.s = s; this.type = 'newsletter.prepare'; }

  async run() {
    const n = this.s.newsletters.prepare();
    return n ? { edition: n.edition } : { skipped: 'sem artigos no periodo' };
  }
}

class NewsletterDispatchJob {
  constructor(s) { this.s = s; this.type = 'newsletter.dispatch'; }

  async run(ctx) {
    const n = this.s.db.newsletters.get(ctx.job.payload.newsletterId);
    if (!n || n.status !== 'agendada') return { skipped: true };
    this.s.newsletters.dispatch(n.id);
    return { dispatched: n.id };
  }
}

class NewsletterSendJob {
  constructor(s) { this.s = s; this.type = 'newsletter.send'; }

  async run(ctx) {
    const { db, mail, queue, settings, newsletters } = this.s;
    const id = ctx.job.payload.newsletterId;
    const batch = settings.get('newsletter.lote', 20);
    const rows = db.outbox.find((o) => o.newsletterId === id && ['fila', 'sem_smtp'].includes(o.status), { limit: batch });
    if (!mail.configured()) {
      for (const r of rows) db.outbox.update(r.id, { status: 'sem_smtp', lastError: 'SMTP nao configurado' });
      newsletters.finalize();
      return { blocked: 'SMTP nao configurado; mensagens mantidas na fila' };
    }
    let sent = 0;
    for (const r of rows) { const res = await mail.deliver(r.id); if (res && res.sent) sent++; }
    const left = db.outbox.count((o) => o.newsletterId === id && ['fila', 'sem_smtp'].includes(o.status));
    if (left) queue.enqueue('newsletter.send', { newsletterId: id }, { dedupeKey: 'nl:' + id, runAt: new Date(Date.now() + 5000) });
    newsletters.finalize();
    return { sent, remaining: left };
  }
}

class EmailSendJob {
  constructor(s) { this.s = s; this.type = 'email.send'; }

  async run(ctx) {
    const res = await this.s.mail.deliver(ctx.job.payload.outboxId);
    return res || { skipped: true };
  }
}

class EmailFlushJob {
  constructor(s) { this.s = s; this.type = 'email.flush'; }

  async run() {
    let sent = 0;
    for (const r of this.s.db.outbox.find((o) => o.kind !== 'newsletter' && ['fila', 'sem_smtp'].includes(o.status), { limit: 20 })) { const res = await this.s.mail.deliver(r.id); if (res && res.sent) sent++; }
    return { sent };
  }
}

module.exports = { NewsletterPrepareJob, NewsletterDispatchJob, NewsletterSendJob, EmailSendJob, EmailFlushJob };
