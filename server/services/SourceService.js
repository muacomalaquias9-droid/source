'use strict';
const { NotFoundError, ValidationError } = require('../core/Errors');
const Text = require('../core/Text');
const Source = require('../models/Source');

class SourceService {
  constructor(deps) {
    Object.assign(this, deps);
  }

  view(s) {
    const failing = s.status === 'falha';
    return { id: s.id, name: s.name, url: s.url, feedUrl: s.feedUrl, country: s.country, language: s.language, category: s.category, type: s.type, reliability: s.reliability, intervalMinutes: s.intervalMinutes, enabled: s.active, effectiveStatus: !s.active ? 'inativa' : failing ? 'com_falha' : s.status === 'ok' ? 'ativa' : 'por_testar', status: s.status, lastSyncAt: s.lastSyncAt, lastAttemptAt: s.lastAttemptAt, lastError: s.lastError, lastItemCount: s.lastItemCount, totalCollected: s.totalCollected, consecutiveFailures: s.consecutiveFailures, hasAuth: !!s.authHeaderEnc, notes: s.notes };
  }

  clean(input) {
    const errors = {};
    const out = {};
    if (input.name !== undefined) { out.name = Text.clean(input.name, 100); if (!out.name) errors.name = 'obrigatorio'; }
    if (input.url !== undefined) { out.url = Text.safeUrl(input.url); if (!out.url) errors.url = 'URL invalido'; }
    if (input.feedUrl !== undefined) { out.feedUrl = input.feedUrl ? Text.safeUrl(input.feedUrl) : ''; if (input.feedUrl && !out.feedUrl) errors.feedUrl = 'URL invalido'; }
    for (const k of ['country', 'category', 'notes']) if (input[k] !== undefined) out[k] = Text.clean(input[k], k === 'notes' ? 300 : 60);
    if (input.language !== undefined) out.language = Text.clean(input.language, 8).toLowerCase() || 'pt';
    if (input.type !== undefined && Source.types.includes(input.type)) out.type = input.type;
    if (input.reliability !== undefined && Source.reliabilities.includes(input.reliability)) out.reliability = input.reliability;
    if (input.intervalMinutes !== undefined) out.intervalMinutes = Math.min(Math.max(Number(input.intervalMinutes) || 60, 5), 10080);
    if (input.active !== undefined) out.active = !!input.active;
    if (input.authorization) out.authHeaderEnc = this.vault.encryptText(String(input.authorization).slice(0, 600));
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return out;
  }

  save(ctx, id, input) {
    const data = this.clean(input);
    if (data.active && !(data.feedUrl || (id && this.db.sources.peek(id).feedUrl))) throw new ValidationError({ feedUrl: 'indique o feed antes de ativar' });
    const row = id ? this.db.sources.update(id, { ...data, ...(data.feedUrl !== undefined || data.active === false ? { status: data.active === false ? 'pausada' : 'nunca' } : {}) }) : this.db.sources.insert(data);
    if (!row) throw new NotFoundError();
    this.audit.record(ctx, id ? 'fonte.alterar' : 'fonte.criar', row.id);
    return this.view(row);
  }

  remove(ctx, id) {
    if (!this.db.sources.get(id)) throw new NotFoundError();
    this.db.sources.remove(id);
    this.audit.record(ctx, 'fonte.remover', id, {}, 'aviso');
  }

  async fetchFeed(source) {
    const auth = source.authHeaderEnc ? this.vault.decryptText(source.authHeaderEnc) : '';
    return this.fetcher.get(source.feedUrl || source.url, { etag: source.etag, lastModified: source.lastModified, authorization: auth });
  }

  async test(ctx, id) {
    const s = this.db.sources.get(id);
    if (!s) throw new NotFoundError();
    if (!(s.feedUrl || s.url)) throw new ValidationError({ feedUrl: 'sem feed configurado' });
    const started = Date.now();
    try {
      const res = await this.fetchFeed({ ...s, etag: '', lastModified: '' });
      if (res.status >= 400) throw new Error('HTTP ' + res.status);
      const entries = this.parser.parse(res.body);
      if (!entries.length) throw new Error('feed sem entradas reconhecidas (formato RSS/Atom esperado)');
      this.db.sources.update(id, { status: s.active ? 'ok' : s.status, lastError: '' });
      this.audit.record(ctx, 'fonte.testar', id);
      return { ok: true, ms: Date.now() - started, entries: entries.length, sample: entries.slice(0, 5).map((e) => ({ title: e.title, published: e.published })) };
    } catch (err) {
      return { ok: false, ms: Date.now() - started, error: Text.truncate(err.message, 200) };
    }
  }

  async sync(id) {
    const s = this.db.sources.get(id);
    if (!s || !(s.feedUrl || s.url)) return { skipped: true };
    const now = new Date().toISOString();
    try {
      const res = await this.fetchFeed(s);
      if (res.status === 304) { this.db.sources.update(id, { lastAttemptAt: now, lastSyncAt: now, status: 'ok', lastError: '', consecutiveFailures: 0, lastItemCount: 0 }); return { added: 0, notModified: true }; }
      if (res.status >= 400) throw new Error('HTTP ' + res.status);
      const entries = this.parser.parse(res.body);
      if (!entries.length) throw new Error('feed sem entradas reconhecidas');
      let added = 0;
      for (const e of entries.slice(0, 80)) {
        const urlHash = this.vault.sha256(e.link);
        if (this.db.items.byUnique('urlHash', urlHash)) continue;
        const item = this.db.items.insert({ sourceId: id, urlHash, url: e.link, title: Text.truncate(e.title, 300), excerpt: e.excerpt, author: e.author, publishedAt: e.published, fetchedAt: now, language: s.language, status: 'novo' });
        this.queue.enqueue('item.analyze', { itemId: item.id }, { dedupeKey: 'analisar:' + item.id });
        added++;
      }
      this.db.sources.update(id, { lastAttemptAt: now, lastSyncAt: now, status: 'ok', lastError: '', consecutiveFailures: 0, lastItemCount: added, totalCollected: s.totalCollected + added, etag: String(res.headers.etag || ''), lastModified: String(res.headers['last-modified'] || '') });
      return { added, total: entries.length };
    } catch (err) {
      const failures = s.consecutiveFailures + 1;
      const message = Text.truncate(err.message || 'erro', 300);
      this.db.sources.update(id, { lastAttemptAt: now, status: 'falha', lastError: message, consecutiveFailures: failures });
      if (failures === 3) this.bus.emit('fonte:falha', { name: s.name, error: message });
      throw err;
    }
  }

  due() {
    const now = Date.now();
    return this.db.sources.find((s) => s.active && (s.feedUrl || s.url) && (!s.lastAttemptAt || now - new Date(s.lastAttemptAt).getTime() >= s.intervalMinutes * 60000 * (s.status === 'falha' ? Math.min(2 ** s.consecutiveFailures, 8) : 1)));
  }

  health() {
    const rows = this.db.sources.snapshot();
    return { total: rows.length, active: rows.filter((s) => s.active && s.status === 'ok').length, failing: rows.filter((s) => s.active && s.status === 'falha').length, disabled: rows.filter((s) => !s.active).length, untested: rows.filter((s) => s.active && s.status === 'nunca').length };
  }
}

module.exports = SourceService;
