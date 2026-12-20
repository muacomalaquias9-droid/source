'use strict';
const os = require('node:os');
const SmtpClient = require('./SmtpClient');
const Text = require('../core/Text');

class MailService {
  constructor(db, settings, vault, logger, config) {
    this.config = config;
    this.db = db;
    this.settings = settings;
    this.vault = vault;
    this.logger = logger;
  }

  configured() {
    return !!(this.settings.get('smtp.host') && this.settings.get('smtp.remetente'));
  }

  client() {
    return new SmtpClient({ host: this.settings.get('smtp.host'), port: Number(this.settings.get('smtp.porta', 587)), secure: !!this.settings.get('smtp.seguro', false), user: this.settings.get('smtp.utilizador'), pass: this.settings.get('smtp.senha'), from: this.settings.get('smtp.remetente'), hostname: os.hostname() });
  }

  queue(data) {
    return this.db.outbox.insert({ ...data, trackId: this.vault.token(18) });
  }

  async deliver(id) {
    const row = this.db.outbox.get(id);
    if (!row || !['fila', 'sem_smtp', 'falha'].includes(row.status)) return null;
    if (!this.configured()) { this.db.outbox.update(id, { status: 'sem_smtp', lastError: 'SMTP nao configurado' }); return { sent: false, reason: 'sem_smtp' }; }
    this.db.outbox.update(id, { status: 'enviando', attempts: row.attempts + 1 });
    try {
      const sub = row.subscriberId ? this.db.subscribers.peek(row.subscriberId) : null;
      const unsub = this.config.siteUrl;
      const res = await this.client().send({ to: row.to, subject: row.subject, html: row.html, text: row.text, unsubscribe: unsub && sub ? unsub + '/newsletter/cancelar?t=' + sub.unsubToken : '' });
      this.db.outbox.update(id, { status: 'aceite', sentAt: new Date().toISOString(), messageId: res.messageId, lastError: '', html: row.kind === 'newsletter' ? row.html : '' });
      if (sub) this.db.subscribers.update(sub.id, { lastSentAt: new Date().toISOString(), failures: 0 });
      return { sent: true };
    } catch (err) {
      const attempts = row.attempts + 1;
      this.db.outbox.update(id, { status: attempts >= 3 ? 'falha' : 'fila', lastError: Text.truncate(err.message, 250) });
      const sub = row.subscriberId ? this.db.subscribers.peek(row.subscriberId) : null;
      if (sub && attempts >= 3) this.db.subscribers.update(sub.id, { failures: sub.failures + 1, status: sub.failures + 1 >= 3 && /550|551|553|554|user unknown|mailbox/i.test(err.message) ? 'invalido' : sub.status });
      this.logger.warn('mail', 'falha ao enviar para ' + row.to.replace(/^(.).*(@.*)$/, '$1***$2') + ': ' + err.message);
      return { sent: false, error: err.message };
    }
  }

  stats(newsletterId) {
    const rows = this.db.outbox.find(newsletterId ? { newsletterId } : { kind: 'newsletter' });
    const count = (s) => rows.filter((r) => r.status === s).length;
    return { attempted: rows.filter((r) => r.attempts > 0).length, accepted: count('aceite'), failed: count('falha'), queued: count('fila') + count('sem_smtp'), opens: rows.filter((r) => r.opens > 0).length, clicks: rows.reduce((s, r) => s + r.clicks, 0), bounces: null, bouncesNote: 'Devolucoes (bounces) so sao conhecidas com webhook do fornecedor de e-mail; nao sao inventadas.' };
  }
}

module.exports = MailService;
