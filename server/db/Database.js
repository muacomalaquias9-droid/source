'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Storage = require('./Storage');
const Schema = require('./Schema');
const Collection = require('./Collection');

class Database {
  constructor(config, vault, logger) {
    this.config = config;
    this.logger = logger;
    this.storage = new Storage(config.dataDir, vault);
    this.collections = new Map();
    this.dirty = new Set();
    this.timer = null;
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
    if (!this.timer) {
      this.timer = setTimeout(() => this.flush(), 250);
      this.timer.unref();
    }
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    for (const name of this.dirty) {
      try {
        this.storage.write(name, this.collections.get(name).snapshot());
      } catch (err) {
        this.logger.error('db', 'falha ao gravar ' + name + ': ' + err.message);
      }
    }
    this.dirty.clear();
  }

  backupTo(targetDir) {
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
    this.flush();
  }
}

module.exports = Database;
