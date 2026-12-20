'use strict';
const fs = require('node:fs');
const path = require('node:path');

class ModelStore {
  constructor(dataDir, name, memoryOnly) {
    this.memory = !!memoryOnly;
    if (this.memory) return;
    this.dir = path.join(dataDir, 'ia');
    this.file = path.join(this.dir, name + '.json');
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
  }

  load() {
    if (this.memory) return null;
    try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { return null; }
  }

  save(data) {
    if (this.memory) return;
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
    fs.renameSync(tmp, this.file);
  }
}

module.exports = ModelStore;
