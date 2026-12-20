'use strict';
const { ValidationError } = require('../core/Errors');

class Schema {
  constructor(fields) {
    this.fields = fields;
  }

  fallback(def) {
    if (typeof def.default === 'function') return def.default();
    if (def.default !== undefined) return structuredClone(def.default);
    return undefined;
  }

  coerce(name, def, value, errors) {
    if (value === undefined || value === null) return value;
    switch (def.type) {
      case 'string': {
        if (typeof value !== 'string') { errors[name] = 'texto esperado'; return value; }
        const v = def.trim === false ? value : value.trim();
        if (def.max && v.length > def.max) errors[name] = 'maximo ' + def.max + ' caracteres';
        if (def.min && v.length < def.min) errors[name] = 'minimo ' + def.min + ' caracteres';
        if (def.pattern && v && !def.pattern.test(v)) errors[name] = 'formato invalido';
        if (def.enum && !def.enum.includes(v)) errors[name] = 'valor nao permitido';
        return v;
      }
      case 'number': {
        const n = typeof value === 'number' ? value : Number(value);
        if (!Number.isFinite(n)) { errors[name] = 'numero esperado'; return value; }
        if (def.min !== undefined && n < def.min) errors[name] = 'minimo ' + def.min;
        if (def.max !== undefined && n > def.max) errors[name] = 'maximo ' + def.max;
        return n;
      }
      case 'boolean':
        return value === true || value === 'true' || value === 1 || value === '1';
      case 'array':
        if (!Array.isArray(value)) { errors[name] = 'lista esperada'; return value; }
        if (def.max && value.length > def.max) errors[name] = 'demasiados itens';
        return value;
      case 'object':
        if (typeof value !== 'object' || Array.isArray(value)) { errors[name] = 'objecto esperado'; return value; }
        return value;
      case 'date': {
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) { errors[name] = 'data invalida'; return value; }
        return d.toISOString();
      }
      default:
        return value;
    }
  }

  build(data) {
    const errors = {};
    const doc = {};
    for (const [name, def] of Object.entries(this.fields)) {
      let value = data[name];
      if (value === undefined || value === null) value = this.fallback(def);
      if ((value === undefined || value === null || value === '') && def.required) { errors[name] = 'obrigatorio'; continue; }
      doc[name] = this.coerce(name, def, value, errors);
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return doc;
  }

  patch(existing, changes) {
    const errors = {};
    const doc = { ...existing };
    for (const [name, value] of Object.entries(changes)) {
      const def = this.fields[name];
      if (!def || def.locked) continue;
      if (def.required && (value === undefined || value === null || value === '')) { errors[name] = 'obrigatorio'; continue; }
      doc[name] = this.coerce(name, def, value, errors);
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return doc;
  }
}

module.exports = Schema;
