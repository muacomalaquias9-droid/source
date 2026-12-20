'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Text = require('./Text');

class TemplateEngine {
  constructor(viewsDir, iconDir, translator) {
    this.dir = viewsDir;
    this.iconDir = iconDir;
    this.translator = translator;
    this.cache = new Map();
    this.icons = new Map();
  }

  load(name) {
    const file = path.join(this.dir, name + '.html');
    const mtime = fs.statSync(file).mtimeMs;
    const hit = this.cache.get(name);
    if (hit && hit.mtime === mtime) return hit.nodes;
    const nodes = this.compile(fs.readFileSync(file, 'utf8'));
    this.cache.set(name, { mtime, nodes });
    return nodes;
  }

  compile(source) {
    const root = { children: [] };
    const stack = [root];
    const pattern = /\{\{\{([\s\S]+?)\}\}\}|\{\{([\s\S]+?)\}\}/g;
    let last = 0;
    let m;
    const top = () => stack[stack.length - 1];
    const target = () => (top().inElse ? top().otherwise : top().children);
    while ((m = pattern.exec(source))) {
      if (m.index > last) target().push({ type: 'text', value: source.slice(last, m.index) });
      last = pattern.lastIndex;
      const raw = m[1] !== undefined;
      const tag = (m[1] !== undefined ? m[1] : m[2]).trim();
      if (raw) target().push({ type: 'var', path: tag, raw: true });
      else if (tag.startsWith('#each ')) { const n = { type: 'each', path: tag.slice(6).trim(), children: [], otherwise: [], inElse: false }; target().push(n); stack.push(n); }
      else if (tag.startsWith('#if ')) { const n = { type: 'if', expr: tag.slice(4).trim(), children: [], otherwise: [], inElse: false }; target().push(n); stack.push(n); }
      else if (tag === 'else') top().inElse = true;
      else if (tag === '/each' || tag === '/if') stack.pop();
      else if (tag.startsWith('> ')) target().push({ type: 'partial', name: tag.slice(2).trim() });
      else if (tag.startsWith('t ')) target().push({ type: 't', key: tag.slice(2).trim().replace(/^["']|["']$/g, '') });
      else if (tag.startsWith('icon ')) target().push({ type: 'icon', name: tag.slice(5).trim().replace(/^["']|["']$/g, '') });
      else target().push({ type: 'var', path: tag, raw: false });
    }
    if (last < source.length) target().push({ type: 'text', value: source.slice(last) });
    return root.children;
  }

  lookup(scopes, expr) {
    if (expr === 'this') return scopes[scopes.length - 1].value;
    const parts = expr.split('.');
    for (let i = scopes.length - 1; i >= 0; i--) {
      const scope = scopes[i];
      if (parts[0].startsWith('@')) {
        if (parts[0] === '@index' && scope.meta) return scope.meta.index;
        if (parts[0] === '@number' && scope.meta) return scope.meta.index + 1;
        if (parts[0] === '@first' && scope.meta) return scope.meta.index === 0;
        if (parts[0] === '@last' && scope.meta) return scope.meta.last;
        continue;
      }
      let v = scope.value;
      if (v === null || typeof v !== 'object') continue;
      if (!(parts[0] in v)) continue;
      for (const p of parts) {
        if (v === null || v === undefined || typeof v !== 'object' || !Object.prototype.hasOwnProperty.call(v, p)) { v = undefined; break; }
        v = v[p];
      }
      return v;
    }
    return undefined;
  }

  truthy(v) {
    if (Array.isArray(v)) return v.length > 0;
    return !!v;
  }

  evaluate(scopes, expr) {
    const eq = expr.match(/^(.+?)\s*(==|!=)\s*"(.*)"$/);
    if (eq) {
      const same = String(this.lookup(scopes, eq[1].trim())) === eq[3];
      return eq[2] === '==' ? same : !same;
    }
    if (expr.startsWith('!')) return !this.truthy(this.lookup(scopes, expr.slice(1).trim()));
    return this.truthy(this.lookup(scopes, expr));
  }

  icon(name) {
    if (!/^[a-z0-9-]+$/.test(name)) return '';
    if (!this.icons.has(name)) {
      const file = path.join(this.iconDir, name + '.svg');
      this.icons.set(name, fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/<\?xml[^>]*\?>/, '').trim() : '');
    }
    return this.icons.get(name);
  }

  renderNodes(nodes, scopes, lang) {
    let out = '';
    for (const n of nodes) {
      switch (n.type) {
        case 'text': out += n.value; break;
        case 'var': {
          const v = this.lookup(scopes, n.path);
          out += n.raw ? (v === undefined || v === null ? '' : String(v)) : Text.escape(v);
          break;
        }
        case 't': out += Text.escape(this.translator.t(lang, n.key)); break;
        case 'icon': out += this.icon(n.name); break;
        case 'partial': out += this.renderNodes(this.load('partials/' + n.name), scopes, lang); break;
        case 'if': out += this.renderNodes(this.evaluate(scopes, n.expr) ? n.children : n.otherwise, scopes, lang); break;
        case 'each': {
          const list = this.lookup(scopes, n.path);
          if (!Array.isArray(list) || !list.length) { out += this.renderNodes(n.otherwise, scopes, lang); break; }
          list.forEach((item, index) => {
            out += this.renderNodes(n.children, [...scopes, { value: item, meta: { index, last: index === list.length - 1 } }], lang);
          });
          break;
        }
        default: break;
      }
    }
    return out;
  }

  render(name, data, lang) {
    return this.renderNodes(this.load(name), [{ value: data }], lang || 'pt');
  }
}

module.exports = TemplateEngine;
