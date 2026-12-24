'use strict';
const crypto = require('node:crypto');
const zlib = require('node:zlib');

class RemoteStorage {
  constructor(kv, vault, prefix) {
    this.kv = kv;
    this.vault = vault;
    this.prefix = (prefix || 'olho') + ':db:';
    this.chunk = 350000;
    this.cache = new Map();
    this.bytes = new Map();
    this.casScript = "local cur = redis.call('GET', KEYS[1]) if cur == false then cur = '' end if cur ~= ARGV[1] then return 0 end redis.call('SET', KEYS[1], ARGV[2]) return 1";
  }

  pointerKey(name) {
    return this.prefix + name + ':p';
  }

  chunkKey(name, gen, i) {
    return this.prefix + name + ':g:' + gen + ':' + i;
  }

  parse(pointer) {
    const m = String(pointer || '').match(/^(\d+)\.([a-f0-9]+)\.(\d+)$/);
    return m ? { ver: Number(m[1]), gen: m[2], n: Number(m[3]) } : null;
  }

  async pointers(names) {
    const out = await this.kv.pipeline(names.map((n) => ['GET', this.pointerKey(n)]));
    return out.map((p) => p || '');
  }

  previousKey(name) {
    return this.prefix + name + ':anterior';
  }

  async load(name, pointer) {
    try {
      return await this.fetch(name, pointer);
    } catch (err) {
      const previous = this.parse(await this.kv.command(['GET', this.previousKey(name)]));
      if (!previous) throw err;
      const copy = await this.fetch(name, previous.ver + '.' + previous.gen + '.' + previous.n);
      return { pointer, docs: copy.docs };
    }
  }

  async fetch(name, pointer) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const p = this.parse(pointer);
      if (!p) return { pointer: '', docs: [] };
      const parts = await this.kv.pipeline(Array.from({ length: p.n }, (_, i) => ['GET', this.chunkKey(name, p.gen, i)]));
      if (parts.every((x) => typeof x === 'string')) {
        const text = parts.join('');
        this.bytes.set(name, text.length);
        const raw = zlib.gunzipSync(this.vault.decrypt(Buffer.from(text, 'base64')));
        return { pointer, docs: JSON.parse(raw.toString('utf8')).docs };
      }
      pointer = (await this.pointers([name]))[0];
    }
    throw new Error('nao foi possivel ler a colecao ' + name);
  }

  async preload(names) {
    const pointers = await this.pointers(names);
    const loaded = await Promise.all(names.map((n, i) => this.load(n, pointers[i])));
    names.forEach((n, i) => this.cache.set(n, loaded[i]));
    return loaded.map((l) => l.pointer);
  }

  read(name) {
    const hit = this.cache.get(name);
    this.cache.delete(name);
    return hit ? hit.docs : [];
  }

  pack(docs) {
    return this.vault.encrypt(zlib.gzipSync(Buffer.from(JSON.stringify({ v: 1, docs }), 'utf8'))).toString('base64');
  }

  async save(name, docs, expected) {
    const text = this.pack(docs);
    const prev = this.parse(expected);
    const gen = crypto.randomBytes(4).toString('hex');
    const pieces = [];
    for (let i = 0; i < text.length || i === 0; i += this.chunk) pieces.push(text.slice(i, i + this.chunk));
    const pointer = ((prev ? prev.ver : 0) + 1) + '.' + gen + '.' + pieces.length;
    let batch = [];
    let size = 0;
    for (let i = 0; i < pieces.length; i++) {
      batch.push(['SET', this.chunkKey(name, gen, i), pieces[i], 'EX', '86400']);
      size += pieces[i].length;
      if (size > 600000 || i === pieces.length - 1) { await this.kv.pipeline(batch); batch = []; size = 0; }
    }
    const swapped = await this.kv.command(['EVAL', this.casScript, '1', this.pointerKey(name), expected || '', pointer]);
    if (Number(swapped) !== 1) {
      await this.kv.pipeline(pieces.map((_, i) => ['DEL', this.chunkKey(name, gen, i)])).catch(() => {});
      return { ok: false };
    }
    await this.kv.pipeline(pieces.map((_, i) => ['PERSIST', this.chunkKey(name, gen, i)])).catch(() => {});
    if (prev) {
      try {
        const older = this.parse(await this.kv.command(['GET', this.previousKey(name)]));
        await this.kv.command(['SET', this.previousKey(name), expected]);
        if (older) await this.kv.pipeline(Array.from({ length: older.n }, (_, i) => ['EXPIRE', this.chunkKey(name, older.gen, i), '120']));
      } catch (e) {}
    }
    this.bytes.set(name, text.length);
    return { ok: true, pointer };
  }

  sizes() {
    return [...this.bytes.entries()].map(([name, bytes]) => ({ name, bytes }));
  }
}

module.exports = RemoteStorage;
