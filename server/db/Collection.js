'use strict';
const crypto = require('node:crypto');
const { ConflictError } = require('../core/Errors');

class Collection {
  constructor(name, schema, storage, onDirty) {
    this.name = name;
    this.schema = schema;
    this.storage = storage;
    this.onDirty = onDirty;
    this.docs = new Map();
    this.uniques = new Map();
    this.indexes = new Map();
    this.changes = new Map();
    this.rev = 0;
    for (const [field, def] of Object.entries(schema.fields)) {
      if (def.unique) this.uniques.set(field, new Map());
      if (def.index) this.indexes.set(field, new Map());
    }
    for (const doc of storage.read(name)) {
      this.docs.set(doc.id, doc);
      this.link(doc);
    }
  }

  uniqueKey(value) {
    return String(value).toLowerCase();
  }

  link(doc) {
    for (const [field, map] of this.uniques) {
      if (doc[field] !== undefined && doc[field] !== null && doc[field] !== '') map.set(this.uniqueKey(doc[field]), doc.id);
    }
    for (const [field, map] of this.indexes) {
      const raw = doc[field];
      if (raw === undefined || raw === null) continue;
      for (const key of Array.isArray(raw) ? raw : [raw]) {
        if (!map.has(key)) map.set(key, new Set());
        map.get(key).add(doc.id);
      }
    }
  }

  unlink(doc) {
    for (const [field, map] of this.uniques) {
      if (doc[field] !== undefined && doc[field] !== null) map.delete(this.uniqueKey(doc[field]));
    }
    for (const [field, map] of this.indexes) {
      const raw = doc[field];
      if (raw === undefined || raw === null) continue;
      for (const key of Array.isArray(raw) ? raw : [raw]) {
        const set = map.get(key);
        if (set) { set.delete(doc.id); if (!set.size) map.delete(key); }
      }
    }
  }

  checkUnique(doc, selfId) {
    for (const [field, map] of this.uniques) {
      const value = doc[field];
      if (value === undefined || value === null || value === '') continue;
      const owner = map.get(this.uniqueKey(value));
      if (owner && owner !== selfId) throw new ConflictError('Ja existe um registo com este valor', { [field]: 'ja existe' });
    }
  }

  insert(data) {
    const doc = this.schema.build(data);
    const now = new Date().toISOString();
    doc.id = data.id && /^[a-f0-9]{16}$/.test(data.id) ? data.id : crypto.randomBytes(8).toString('hex');
    doc.createdAt = now;
    doc.updatedAt = now;
    this.checkUnique(doc, null);
    this.docs.set(doc.id, doc);
    this.link(doc);
    this.changes.set(doc.id, ++this.rev);
    this.onDirty(this);
    return structuredClone(doc);
  }

  update(id, changes) {
    const current = this.docs.get(id);
    if (!current) return null;
    const next = this.schema.patch(current, changes);
    next.updatedAt = new Date().toISOString();
    this.checkUnique(next, id);
    this.unlink(current);
    this.docs.set(id, next);
    this.link(next);
    this.changes.set(id, ++this.rev);
    this.onDirty(this);
    return structuredClone(next);
  }

  remove(id) {
    const current = this.docs.get(id);
    if (!current) return false;
    this.unlink(current);
    this.docs.delete(id);
    this.changes.set(id, ++this.rev);
    this.onDirty(this);
    return true;
  }

  get(id) {
    const doc = this.docs.get(id);
    return doc ? structuredClone(doc) : null;
  }

  peek(id) {
    return this.docs.get(id) || null;
  }

  byUnique(field, value) {
    const id = this.uniques.get(field)?.get(this.uniqueKey(value));
    return id ? this.get(id) : null;
  }

  test(doc, where) {
    if (typeof where === 'function') return where(doc);
    for (const [key, cond] of Object.entries(where || {})) {
      const value = doc[key];
      if (cond !== null && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
        for (const [op, expected] of Object.entries(cond)) if (!this.compare(op, value, expected)) return false;
      } else if (Array.isArray(value) ? !value.includes(cond) : value !== cond) {
        return false;
      }
    }
    return true;
  }

  compare(op, value, expected) {
    switch (op) {
      case '$ne': return value !== expected;
      case '$gt': return value > expected;
      case '$gte': return value >= expected;
      case '$lt': return value < expected;
      case '$lte': return value <= expected;
      case '$in': return Array.isArray(value) ? value.some((v) => expected.includes(v)) : expected.includes(value);
      case '$nin': return !expected.includes(value);
      case '$has': return Array.isArray(value) && value.includes(expected);
      case '$like': return typeof value === 'string' && value.toLowerCase().includes(String(expected).toLowerCase());
      case '$exists': return (value !== undefined && value !== null && value !== '') === expected;
      default: return false;
    }
  }

  candidates(where) {
    if (where && typeof where === 'object' && typeof where !== 'function') {
      for (const [field, map] of this.indexes) {
        const cond = where[field];
        if (cond !== undefined && (typeof cond !== 'object' || cond === null)) {
          const ids = map.get(cond);
          return ids ? [...ids].map((id) => this.docs.get(id)) : [];
        }
      }
    }
    return this.docs.values();
  }

  find(where, options) {
    const opts = options || {};
    let rows = [];
    for (const doc of this.candidates(where)) if (doc && this.test(doc, where)) rows.push(doc);
    if (opts.sort) rows = this.order(rows, opts.sort);
    if (opts.offset) rows = rows.slice(opts.offset);
    if (opts.limit) rows = rows.slice(0, opts.limit);
    return rows.map((d) => structuredClone(d));
  }

  page(where, options) {
    const opts = options || {};
    const total = this.count(where);
    const limit = Math.min(opts.limit || 20, 100);
    const page = Math.max(opts.page || 1, 1);
    const items = this.find(where, { sort: opts.sort, limit, offset: (page - 1) * limit });
    return { items, total, page, pages: Math.max(Math.ceil(total / limit), 1), limit };
  }

  order(rows, sort) {
    const keys = String(sort).split(',').map((s) => ({ k: s.replace(/^-/, ''), d: s.startsWith('-') ? -1 : 1 }));
    return rows.sort((a, b) => {
      for (const { k, d } of keys) {
        const x = a[k];
        const y = b[k];
        if (x === y) continue;
        if (x === undefined || x === null) return 1;
        if (y === undefined || y === null) return -1;
        return (x > y ? 1 : -1) * d;
      }
      return 0;
    });
  }

  one(where, sort) {
    const rows = this.find(where, { sort, limit: 1 });
    return rows[0] || null;
  }

  count(where) {
    if (!where) return this.docs.size;
    let n = 0;
    for (const doc of this.candidates(where)) if (doc && this.test(doc, where)) n++;
    return n;
  }

  all() {
    return [...this.docs.values()].map((d) => structuredClone(d));
  }

  snapshot() {
    return [...this.docs.values()];
  }

  pending() {
    return new Map(this.changes);
  }

  settle(sent) {
    for (const [id, rev] of sent) if (this.changes.get(id) === rev) this.changes.delete(id);
  }

  rebase(remoteDocs, log) {
    const mine = this.docs;
    this.docs = new Map();
    for (const m of this.uniques.values()) m.clear();
    for (const m of this.indexes.values()) m.clear();
    for (const doc of remoteDocs) { this.docs.set(doc.id, doc); this.link(doc); }
    for (const id of [...this.changes.keys()]) {
      const local = mine.get(id);
      const prev = this.docs.get(id);
      if (!local) {
        if (prev) { this.unlink(prev); this.docs.delete(id); }
        continue;
      }
      try { this.checkUnique(local, id); } catch (e) {
        this.changes.delete(id);
        if (log) log('registo ' + id + ' descartado por conflito de valor unico em ' + this.name);
        continue;
      }
      if (prev) this.unlink(prev);
      this.docs.set(id, local);
      this.link(local);
    }
  }

  replace(docs) {
    for (const id of this.docs.keys()) this.changes.set(id, ++this.rev);
    this.docs = new Map();
    for (const m of this.uniques.values()) m.clear();
    for (const m of this.indexes.values()) m.clear();
    for (const doc of docs) { this.docs.set(doc.id, doc); this.link(doc); this.changes.set(doc.id, ++this.rev); }
    this.onDirty(this);
  }

  clear() {
    for (const id of this.docs.keys()) this.changes.set(id, ++this.rev);
    this.docs.clear();
    for (const m of this.uniques.values()) m.clear();
    for (const m of this.indexes.values()) m.clear();
    this.onDirty(this);
  }
}

module.exports = Collection;
