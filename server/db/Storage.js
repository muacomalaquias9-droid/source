'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

class Storage {
  constructor(dir, vault) {
    this.dir = path.join(dir, 'db');
    this.vault = vault;
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
  }

  file(name) {
    return path.join(this.dir, name + '.olho');
  }

  read(name) {
    const file = this.file(name);
    if (!fs.existsSync(file)) return [];
    const raw = this.vault.decrypt(fs.readFileSync(file));
    return JSON.parse(zlib.gunzipSync(raw).toString('utf8')).docs;
  }

  write(name, docs) {
    const file = this.file(name);
    const tmp = file + '.tmp';
    const packed = zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, docs }), 'utf8'));
    fs.writeFileSync(tmp, this.vault.encrypt(packed), { mode: 0o600 });
    fs.renameSync(tmp, file);
  }

  sizes() {
    return fs.readdirSync(this.dir).filter((f) => f.endsWith('.olho')).map((f) => ({ name: f.replace('.olho', ''), bytes: fs.statSync(path.join(this.dir, f)).size }));
  }
}

module.exports = Storage;
