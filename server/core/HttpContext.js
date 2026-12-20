'use strict';
const zlib = require('node:zlib');
const { AppError } = require('./Errors');

class HttpContext {
  constructor(req, res, app) {
    this.req = req;
    this.res = res;
    this.app = app;
    this.method = req.method;
    this.url = new URL(req.url, 'http://localhost');
    try { this.path = decodeURIComponent(this.url.pathname); } catch (e) { this.path = this.url.pathname; }
    this.rawQuery = this.url.search.slice(1);
    this.query = Object.create(null);
    let n = 0;
    for (const [k, v] of this.url.searchParams) if (n++ < 40) this.query[k] = v.slice(0, 2000);
    const forwarded = app.config.bool('CONFIAR_PROXY', false) ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
    this.ip = forwarded || req.socket.remoteAddress || '0.0.0.0';
    this.params = {};
    this.body = {};
    this.cookies = this.parseCookies(req.headers.cookie);
    this.outCookies = [];
    this.user = null;
    this.session = null;
    this.lang = 'pt';
    this.isApi = this.path.startsWith('/api/');
    this.sent = false;
    this.freshAnon = null;
  }

  parseCookies(header) {
    const jar = Object.create(null);
    for (const part of String(header || '').split(';')) {
      const i = part.indexOf('=');
      if (i < 1) continue;
      try { jar[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { /* ignorado */ }
    }
    return jar;
  }

  cookie(name) {
    return this.cookies[name];
  }

  setCookie(name, value, options) {
    const o = options || {};
    let c = `${name}=${encodeURIComponent(value)}; Path=/`;
    if (o.maxAge !== undefined) c += `; Max-Age=${Math.floor(o.maxAge)}`;
    if (o.httpOnly) c += '; HttpOnly';
    if (o.secure) c += '; Secure';
    c += `; SameSite=${o.sameSite || 'Lax'}`;
    this.outCookies.push(c);
  }

  header(name) {
    return String(this.req.headers[name.toLowerCase()] || '');
  }

  limit(bucket, max, windowMs) {
    return this.app.limiter.hit(bucket + ':' + this.ip, max, windowMs);
  }

  readRaw(limit) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      this.req.on('data', (c) => {
        size += c.length;
        if (size > limit) { reject(new AppError(413, 'demasiado_grande', 'Pedido demasiado grande')); this.req.destroy(); return; }
        chunks.push(c);
      });
      this.req.on('end', () => resolve(Buffer.concat(chunks)));
      this.req.on('error', reject);
    });
  }

  async readBody() {
    const type = this.header('content-type').split(';')[0].trim().toLowerCase();
    if (!['application/json', 'application/x-www-form-urlencoded'].includes(type)) return;
    const raw = (await this.readRaw(1024 * 1024)).toString('utf8');
    if (!raw) return;
    if (type === 'application/json') {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) this.body = parsed;
        else throw new Error('forma');
      } catch (e) { throw new AppError(400, 'json_invalido', 'Corpo JSON invalido'); }
    } else {
      this.body = Object.fromEntries(new URLSearchParams(raw));
    }
  }

  send(status, headers, body) {
    if (this.sent) return;
    this.sent = true;
    const res = this.res;
    const out = { ...(headers || {}) };
    if (this.outCookies.length) res.setHeader('Set-Cookie', this.outCookies);
    let payload = body === undefined ? '' : body;
    const type = String(out['Content-Type'] || '');
    const compressible = /^(text\/|application\/(json|xml|javascript)|image\/svg)/.test(type);
    if (compressible && Buffer.byteLength(payload) > 1024 && /\bgzip\b/.test(this.header('accept-encoding'))) {
      payload = zlib.gzipSync(Buffer.isBuffer(payload) ? payload : Buffer.from(payload));
      out['Content-Encoding'] = 'gzip';
      out.Vary = 'Accept-Encoding';
    }
    out['Content-Length'] = Buffer.byteLength(payload);
    res.writeHead(status, out);
    res.end(this.method === 'HEAD' ? undefined : payload);
  }

  json(data, status) {
    this.send(status || 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, JSON.stringify(data));
  }

  html(markup, status, extra) {
    this.send(status || 200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ...(extra || {}) }, markup);
  }

  text(content, type, status, extra) {
    this.send(status || 200, { 'Content-Type': (type || 'text/plain') + '; charset=utf-8', 'Cache-Control': 'no-cache', ...(extra || {}) }, content);
  }

  redirect(location, status) {
    this.send(status || 302, { Location: location, 'Cache-Control': 'no-store' }, '');
  }

  noContent() {
    this.send(204, { 'Cache-Control': 'no-store' }, '');
  }
}

module.exports = HttpContext;
