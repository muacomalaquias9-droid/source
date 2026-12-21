'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const BlobStore = require('../db/BlobStore');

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
    this.skip = new Set(['sessions', 'jobs']);
    this.keep = 10;
    if (this.managed) {
      this.kv = db.kv;
      this.vault = db.storage.vault;
      this.blobs = BlobStore.create(config, db.kv, 'backups');
      this.indexKey = 'olho:backups:index';
    } else {
      fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    }
  }

  async remoteIndex() {
    const raw = await this.kv.command(['GET', this.indexKey]);
    try { return JSON.parse(raw || '[]'); } catch (e) { return []; }
  }

  async saveRemoteIndex(list) {
    await this.kv.command(['SET', this.indexKey, JSON.stringify(list.slice(-60))]);
  }

  async runRemote(origin) {
    const started = new Date();
    const id = started.toISOString().replace(/[:.]/g, '-');
    const entry = { id, origin: origin || 'automatico', startedAt: started.toISOString(), status: 'falhou', records: 0, bytes: 0, checksum: '', verified: false, error: '' };
    try {
      await this.db.commit(true);
      const collections = {};
      for (const [name, c] of this.db.collections) {
        if (this.skip.has(name)) continue;
        collections[name] = c.snapshot();
        entry.records += c.docs.size;
      }
      const packed = this.vault.encrypt(zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, at: entry.startedAt, collections }))));
      entry.bytes = packed.length;
      entry.checksum = crypto.createHash('sha256').update(packed).digest('hex');
      await this.blobs.put(id + '.bak', packed);
      const back = await this.blobs.get(id + '.bak');
      entry.verified = !!back && crypto.createHash('sha256').update(back).digest('hex') === entry.checksum && !!JSON.parse(zlib.gunzipSync(this.vault.decrypt(back)).toString('utf8')).collections;
      entry.status = entry.verified ? 'ok' : 'falhou';
      if (!entry.verified) entry.error = 'verificacao de leitura falhou';
    } catch (err) {
      entry.error = err.message;
    }
    entry.finishedAt = new Date().toISOString();
    let list = await this.remoteIndex();
    list.push(entry);
    const ok = list.filter((h) => h.status === 'ok');
    const drop = new Set(ok.slice(0, Math.max(0, ok.length - this.keep)).map((h) => h.id));
    for (const h of list) if (drop.has(h.id)) await this.blobs.delete(h.id + '.bak').catch(() => {});
    list = list.filter((h) => !drop.has(h.id));
    await this.saveRemoteIndex(list);
    if (entry.status !== 'ok') this.bus.emit('job:falha', { type: 'backup', error: entry.error });
    this.logger.info('backup', entry.status + ' ' + entry.id);
    return entry;
  }

  async ensureDaily() {
    if (!this.managed || !this.settings.get('backup.ativo', true)) return null;
    const last = (await this.remoteIndex()).filter((h) => h.status === 'ok').pop();
    if (last && Date.now() - new Date(last.startedAt).getTime() < 23 * 36e5) return null;
    return this.runRemote('automatico');
  }

  async download(id) {
    if (!/^[\w-]{10,40}$/.test(String(id))) return null;
    return this.blobs.get(id + '.bak');
  }

  async removeBackup(id) {
    if (!/^[\w-]{10,40}$/.test(String(id))) return;
    await this.blobs.delete(id + '.bak');
    await this.saveRemoteIndex((await this.remoteIndex()).filter((h) => h.id !== id));
  }

  async restore(packed) {
    let data;
    try { data = JSON.parse(zlib.gunzipSync(this.vault.decrypt(packed)).toString('utf8')); } catch (e) { throw new Error('ficheiro de copia invalido ou cifrado com outra chave'); }
    if (!data || data.v !== 1 || !data.collections) throw new Error('formato de copia desconhecido');
    await this.runRemote('antes-de-restaurar');
    let records = 0;
    for (const [name, docs] of Object.entries(data.collections)) {
      const c = this.db.collections.get(name);
      if (!c || this.skip.has(name) || !Array.isArray(docs)) continue;
      c.replace(docs);
      records += docs.length;
    }
    await this.db.commit(true);
    return { records, at: data.at };
  }

  async restoreFrom(id) {
    const packed = await this.download(id);
    if (!packed) throw new Error('copia nao encontrada');
    return this.restore(packed);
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
    if (this.managed) return this.runRemote(origin);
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

  async statusRemote() {
    const hist = await this.remoteIndex();
    const ok = hist.filter((h) => h.status === 'ok').pop();
    return { active: this.settings.get('backup.ativo', true), retentionDays: this.keep, retentionLabel: 'ultimas ' + this.keep + ' copias', remote: true, lastOk: ok ? ok.startedAt : '', lastStatus: hist.length ? hist[hist.length - 1].status : 'nunca', tested: !!(ok && ok.verified), history: hist.slice(-30).reverse() };
  }

  status() {
    if (this.managed) return this.statusRemote();
    const hist = this.history();
    const ok = hist.filter((h) => h.status === 'ok').pop();
    return { active: this.settings.get('backup.ativo', true), retentionDays: this.settings.get('backup.retencaoDias', 14), lastOk: ok ? ok.startedAt : '', lastStatus: hist.length ? hist[hist.length - 1].status : 'nunca', tested: !!(ok && ok.verified), history: hist.slice(-30).reverse() };
  }
}

module.exports = BackupService;
