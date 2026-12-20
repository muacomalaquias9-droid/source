'use strict';

class TranslationService {
  constructor(db, settings) {
    this.db = db;
    this.settings = settings;
    this.maps = new Map();
    this.reload();
  }

  reload() {
    this.maps.clear();
    for (const row of this.db.translations.snapshot()) {
      if (!this.maps.has(row.lang)) this.maps.set(row.lang, new Map());
      this.maps.get(row.lang).set(row.key, row.value);
    }
  }

  languages() {
    const list = this.settings.get('idiomas', []);
    return Array.isArray(list) && list.length ? list : [{ code: 'pt', name: 'Portugu\u00eas', rtl: false }];
  }

  codes() {
    return this.languages().map((l) => l.code);
  }

  dir(lang) {
    const found = this.languages().find((l) => l.code === lang);
    return found && found.rtl ? 'rtl' : 'ltr';
  }

  t(lang, key, vars) {
    let value = (this.maps.get(lang) && this.maps.get(lang).get(key)) || (this.maps.get('pt') && this.maps.get('pt').get(key)) || key;
    if (vars) for (const [k, v] of Object.entries(vars)) value = value.split('{' + k + '}').join(String(v));
    return value;
  }

  bundle(lang) {
    const out = {};
    const base = this.maps.get('pt') || new Map();
    const own = this.maps.get(lang) || new Map();
    for (const [k, v] of base) out[k] = v;
    for (const [k, v] of own) out[k] = v;
    return out;
  }

  set(lang, key, value) {
    const ref = lang + '|' + key;
    const existing = this.db.translations.byUnique('ref', ref);
    if (existing) this.db.translations.update(existing.id, { value });
    else this.db.translations.insert({ ref, lang, key, value });
    if (!this.maps.has(lang)) this.maps.set(lang, new Map());
    this.maps.get(lang).set(key, value);
  }

  coverage() {
    const total = (this.maps.get('pt') || new Map()).size || 1;
    return this.languages().map((l) => ({ ...l, keys: (this.maps.get(l.code) || new Map()).size, total, percent: Math.round(((this.maps.get(l.code) || new Map()).size / total) * 100) }));
  }

  missing(lang) {
    const base = this.maps.get('pt') || new Map();
    const own = this.maps.get(lang) || new Map();
    return [...base.keys()].filter((k) => !own.has(k));
  }

  addLanguage(code, name, rtl) {
    const list = this.languages().filter((l) => l.code !== code);
    list.push({ code, name, rtl: !!rtl });
    this.settings.set('idiomas', list);
  }

  localized(entity, lang, fields) {
    const tr = entity && entity.translations && entity.translations[lang];
    if (!tr) return entity;
    const copy = { ...entity };
    for (const f of fields) if (tr[f]) copy[f] = tr[f];
    return copy;
  }
}

module.exports = TranslationService;
