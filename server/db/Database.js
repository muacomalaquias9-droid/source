'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Storage = require('./Storage');
const RemoteStorage = require('./RemoteStorage');
const Schema = require('./Schema');
const Collection = require('./Collection');

class Database {
  constructor(config, vault, logger, kv) {
    this.config = config;
    this.logger = logger;
    this.kv = kv || null;
    this.remote = !!kv;
    this.storage = this.remote ? new RemoteStorage(kv, vault) : new Storage(config.dataDir, vault);
    this.collections = new Map();
    this.pointers = new Map();
    this.dirty = new Set();
    this.timer = null;
    this.lazy = new Set(['events']);
    this.lazyAfter = config.int('DB_LAZY_MS', 30000);
    this.lazySince = 0;
    this.maxRetries = 6;
  }

  async preload(models) {
    if (!this.remote) return;
    const names = models.map((m) => m.collection);
    const pointers = await this.storage.preload(names);
    names.forEach((n, i) => this.pointers.set(n, pointers[i]));
  }

  register(models) {
    for (const Model of models) {
      const collection = new Collection(Model.collection, new Schema(Model.fields), this.storage, (c) => this.markDirty(c));
      this.collections.set(Model.collection, collection);
      this[Model.collection] = collection;
    }
    return this;
  }

  markDirty(collection) {
    this.dirty.add(collection.name);
    if (this.remote) {
      if (this.lazy.has(collection.name) && !this.lazySince) this.lazySince = Date.now();
      return;
    }
    if (!this.timer) {
      this.timer = setTimeout(() => this.flush(), 250);
      this.timer.unref();
    }
  }

  async sync(withLazy) {
    if (!this.remote) return;
    const names = [...this.collections.keys()].filter((n) => withLazy || !this.lazy.has(n));
    const current = await this.storage.pointers(names);
    for (let i = 0; i < names.length; i++) {
      if (current[i] === (this.pointers.get(names[i]) || '')) continue;
      const loaded = await this.storage.load(names[i], current[i]);
      this.collections.get(names[i]).rebase(loaded.docs, (m) => this.logger.warn('db', m));
      this.pointers.set(names[i], loaded.pointer);
    }
  }

  async persist(name) {
    const collection = this.collections.get(name);
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      const sent = collection.pending();
      if (!sent.size) return true;
      const result = await this.storage.save(name, collection.snapshot(), this.pointers.get(name) || '');
      if (result.ok) {
        this.pointers.set(name, result.pointer);
        collection.settle(sent);
        return true;
      }
      const latest = (await this.storage.pointers([name]))[0];
      const loaded = await this.storage.load(name, latest);
      collection.rebase(loaded.docs, (m) => this.logger.warn('db', m));
      this.pointers.set(name, loaded.pointer);
    }
    throw new Error('conflito persistente ao gravar ' + name);
  }

  async commit(force) {
    if (!this.remote) return this.flush();
    const lazyDue = this.lazySince && Date.now() - this.lazySince >= this.lazyAfter;
    const names = [...this.dirty].filter((n) => force || !this.lazy.has(n) || lazyDue || this.collections.get(n).changes.size >= 40);
    const failed = [];
    for (const name of names) {
      try {
        await this.persist(name);
        if (!this.collections.get(name).changes.size) this.dirty.delete(name);
      } catch (err) {
        this.logger.error('db', 'falha ao gravar ' + name + ': ' + err.message);
        failed.push(name);
      }
    }
    if (![...this.dirty].some((n) => this.lazy.has(n))) this.lazySince = 0;
    return failed;
  }

  flush() {
    if (this.remote) return this.commit(true);
    clearTimeout(this.timer);
    this.timer = null;
    const failed = [];
    for (const name of [...this.dirty]) {
      try {
        this.storage.write(name, this.collections.get(name).snapshot());
        this.dirty.delete(name);
      } catch (err) {
        this.logger.error('db', 'falha ao gravar ' + name + ': ' + err.message);
        failed.push(name);
      }
    }
    return failed;
  }

  async health() {
    const started = Date.now();
    try {
      if (this.remote) {
        const key = 'olho:estado';
        const value = String(started);
        await this.kv.command(['SET', key, value, 'EX', '60']);
        const back = await this.kv.command(['GET', key]);
        return { ok: back === value, mode: 'remota', ms: Date.now() - started, pending: this.dirty.size };
      }
      this.storage.probe();
      return { ok: true, mode: 'ficheiros', ms: Date.now() - started, pending: this.dirty.size };
    } catch (err) {
      this.logger.error('db', 'verificacao falhou: ' + err.message);
      return { ok: false, mode: this.remote ? 'remota' : 'ficheiros', ms: Date.now() - started, pending: this.dirty.size };
    }
  }

  backupTo(targetDir) {
    if (this.remote) throw new Error('as copias de seguranca da base de dados remota sao geridas pelo fornecedor');
    this.flush();
    fs.mkdirSync(targetDir, { recursive: true, mode: 0o700 });
    for (const file of fs.readdirSync(this.storage.dir)) {
      if (file.endsWith('.olho')) fs.copyFileSync(path.join(this.storage.dir, file), path.join(targetDir, file));
    }
    return fs.readdirSync(targetDir).filter((f) => f.endsWith('.olho')).length;
  }

  stats() {
    const sizes = Object.fromEntries(this.storage.sizes().map((s) => [s.name, s.bytes]));
    return [...this.collections.values()].map((c) => ({ name: c.name, records: c.docs.size, bytes: sizes[c.name] || 0 }));
  }

  close() {
    return this.flush();
  }
}

module.exports = Database;
