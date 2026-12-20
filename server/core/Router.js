'use strict';

class Router {
  constructor() {
    this.exact = new Map();
    this.dynamic = [];
  }

  add(method, pattern, handlers) {
    const list = handlers.flat();
    if (!pattern.includes(':')) {
      this.exact.set(method + ' ' + pattern, list);
      return this;
    }
    const segments = pattern.split('/').filter(Boolean);
    this.dynamic.push({ method, segments, handlers: list });
    return this;
  }

  get(pattern, ...h) { return this.add('GET', pattern, h); }
  post(pattern, ...h) { return this.add('POST', pattern, h); }
  put(pattern, ...h) { return this.add('PUT', pattern, h); }
  patch(pattern, ...h) { return this.add('PATCH', pattern, h); }
  delete(pattern, ...h) { return this.add('DELETE', pattern, h); }

  match(method, path) {
    const lookup = method === 'HEAD' ? 'GET' : method;
    const trimmed = path.length > 1 ? path.replace(/\/+$/, '') : path;
    const direct = this.exact.get(lookup + ' ' + trimmed);
    if (direct) return { handlers: direct, params: {} };
    const parts = trimmed.split('/').filter(Boolean);
    for (const route of this.dynamic) {
      if (route.method !== lookup || route.segments.length !== parts.length) continue;
      const params = {};
      let ok = true;
      for (let i = 0; i < parts.length; i++) {
        const seg = route.segments[i];
        if (seg[0] === ':') params[seg.slice(1)] = parts[i];
        else if (seg !== parts[i]) { ok = false; break; }
      }
      if (ok) return { handlers: route.handlers, params };
    }
    return null;
  }

  hasPath(path) {
    for (const m of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) if (this.match(m, path)) return true;
    return false;
  }
}

module.exports = Router;
