'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

class BackupService {
  constructor(config, db, settings, bus, logger) {
    this.config = config;
    this.db = db;
    this.settings = settings;
    this.bus = bus;
    this.logger = logger;
    this.dir = path.join(config.dataDir, 'backups');
    this.indexFile = path.join(this.dir, 'historico.json');
    this.managed = !!db.remote;
    if (!this.managed) fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
  }

  history() {
    if (this.managed) return [];
    try { return JSON.parse(fs.readFileSync(this.indexFile, 'utf8')); } catch (e) { return []; }
  }

  saveHistory(list) {
    if (this.managed) return;
    fs.writeFileSync(this.indexFile, JSON.stringify(list.slice(-200)), { mode: 0o600 });
  }

  checksum(folder) {
    const h = crypto.createHash('sha256');
    for (const f of fs.readdirSync(folder).filter((x) => x.endsWith('.olho')).sort()) h.update(fs.readFileSync(path.join(folder, f)));
    return h.digest('hex');
  }

  run(origin) {
    if (this.managed) throw new Error('as copias de seguranca da base de dados remota sao geridas pelo fornecedor (snapshots do Upstash/Vercel KV)');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const folder = path.join(this.dir, stamp);
    const entry = { id: stamp, origin: origin || 'automatico', startedAt: new Date().toISOString(), status: 'falhou', files: 0, bytes: 0, checksum: '', verified: false, error: '' };
    try {
      entry.files = this.db.backupTo(folder);
      entry.bytes = fs.readdirSync(folder).reduce((s, f) => s + fs.statSync(path.join(folder, f)).size, 0);
      entry.checksum = this.checksum(folder);
      entry.verified = this.verify(folder);
      entry.status = entry.verified ? 'ok' : 'falhou';
      if (!entry.verified) entry.error = 'verificacao de leitura falhou';
    } catch (err) {
      entry.error = err.message;
      fs.rmSync(folder, { recursive: true, force: true });
    }
    entry.finishedAt = new Date().toISOString();
    this.saveHistory([...this.history(), entry]);
    this.prune();
    if (entry.status !== 'ok') this.bus.emit('job:falha', { type: 'backup', error: entry.error });
    this.logger.info('backup', entry.status + ' ' + entry.id);
    return entry;
  }

  verify(folder) {
    try {
      const Storage = require('../db/Storage');
      const probe = new Storage(path.dirname(folder), this.db.storage.vault);
      probe.dir = folder;
      for (const f of fs.readdirSync(folder).filter((x) => x.endsWith('.olho'))) probe.read(f.replace('.olho', ''));
      return true;
    } catch (e) {
      return false;
    }
  }

  prune() {
    const days = this.settings.get('backup.retencaoDias', 14);
    const cut = Date.now() - days * 864e5;
    const hist = this.history();
    for (const h of hist) {
      if (new Date(h.startedAt).getTime() < cut && !h.removed) { fs.rmSync(path.join(this.dir, h.id), { recursive: true, force: true }); h.removed = true; }
    }
    this.saveHistory(hist);
  }

  due() {
    if (this.managed) return false;
    if (!this.settings.get('backup.ativo', true)) return false;
    const last = this.history().filter((h) => h.status === 'ok').pop();
    const hour = this.settings.get('backup.horaUTC', 3);
    if (last && Date.now() - new Date(last.startedAt).getTime() < 23 * 36e5) return false;
    return !last || new Date().getUTCHours() >= hour;
  }

  status() {
    const hist = this.history();
    const ok = hist.filter((h) => h.status === 'ok').pop();
    return { active: this.settings.get('backup.ativo', true), retentionDays: this.settings.get('backup.retencaoDias', 14), lastOk: ok ? ok.startedAt : '', lastStatus: hist.length ? hist[hist.length - 1].status : 'nunca', tested: !!(ok && ok.verified), history: hist.slice(-30).reverse() };
  }
}

module.exports = BackupService;
