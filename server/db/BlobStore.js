'use strict';
const fs = require('node:fs');
const path = require('node:path');

class FileBlobStore {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  file(name) {
    return path.join(this.dir, path.basename(name));
  }

  async put(name, buf) {
    fs.writeFileSync(this.file(name), buf, { mode: 0o600 });
  }

  async get(name) {
    try { return fs.readFileSync(this.file(name)); } catch (e) { return null; }
  }

  async delete(name) {
    fs.rmSync(this.file(name), { force: true });
  }

  async has(name) {
    return fs.existsSync(this.file(name));
  }
}

class RemoteBlobStore {
  constructor(kv, space, prefix) {
    this.kv = kv;
    this.prefix = (prefix || 'olho') + ':blob:' + space + ':';
    this.chunk = 300000;
  }

  async put(name, buf) {
    const text = buf.toString('base64');
    const pieces = [];
    for (let i = 0; i < text.length || i === 0; i += this.chunk) pieces.push(text.slice(i, i + this.chunk));
    for (let i = 0; i < pieces.length; i += 2) await this.kv.pipeline(pieces.slice(i, i + 2).map((p, j) => ['SET', this.prefix + name + ':' + (i + j), p]));
    await this.kv.command(['SET', this.prefix + name + ':n', String(pieces.length)]);
  }

  async get(name) {
    const n = Number(await this.kv.command(['GET', this.prefix + name + ':n']));
    if (!n) return null;
    const parts = await this.kv.pipeline(Array.from({ length: n }, (_, i) => ['GET', this.prefix + name + ':' + i]));
    if (parts.some((p) => typeof p !== 'string')) return null;
    return Buffer.from(parts.join(''), 'base64');
  }

  async delete(name) {
    const n = Number(await this.kv.command(['GET', this.prefix + name + ':n'])) || 0;
    const keys = [this.prefix + name + ':n'].concat(Array.from({ length: n }, (_, i) => this.prefix + name + ':' + i));
    await this.kv.command(['DEL', ...keys]);
  }

  async has(name) {
    return Number(await this.kv.command(['EXISTS', this.prefix + name + ':n'])) === 1;
  }
}

class BlobStore {
  static create(config, kv, space) {
    return kv ? new RemoteBlobStore(kv, space) : new FileBlobStore(require('node:path').join(config.dataDir, space));
  }
}

module.exports = BlobStore;
