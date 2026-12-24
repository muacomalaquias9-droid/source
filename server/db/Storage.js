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

  mirror(name) {
    return path.join(this.dir, 'copia', name + '.olho');
  }

  decode(file) {
    const raw = this.vault.decrypt(fs.readFileSync(file));
    return JSON.parse(zlib.gunzipSync(raw).toString('utf8')).docs;
  }

  read(name) {
    const found = [this.file(name), this.mirror(name), this.file(name) + '.anterior'].filter((f) => fs.existsSync(f));
    let last = null;
    for (const file of found) {
      try { return this.decode(file); } catch (e) { last = e; }
    }
    if (last) throw last;
    return [];
  }

  write(name, docs) {
    const file = this.file(name);
    const tmp = file + '.tmp';
    const packed = zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, docs }), 'utf8'));
    const handle = fs.openSync(tmp, 'w', 0o600);
    try {
      fs.writeFileSync(handle, this.vault.encrypt(packed));
      fs.fsyncSync(handle);
    } finally { fs.closeSync(handle); }
    if (fs.existsSync(file)) fs.copyFileSync(file, file + '.anterior');
    fs.renameSync(tmp, file);
    fs.mkdirSync(path.dirname(this.mirror(name)), { recursive: true, mode: 0o700 });
    fs.copyFileSync(file, this.mirror(name));
  }

  probe() {
    const file = path.join(this.dir, '.estado');
    fs.writeFileSync(file, 'ok', { mode: 0o600 });
    fs.rmSync(file);
  }

  sizes() {
    return fs.readdirSync(this.dir).filter((f) => f.endsWith('.olho')).map((f) => ({ name: f.replace('.olho', ''), bytes: fs.statSync(path.join(this.dir, f)).size }));
  }
}

module.exports = Storage;
