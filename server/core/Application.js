'use strict';
const http = require('node:http');
const HttpContext = require('./HttpContext');
const Router = require('./Router');
const StaticServer = require('./StaticServer');
const { AppError } = require('./Errors');

class Application {
  constructor(parts) {
    Object.assign(this, parts);
    this.router = new Router();
    this.static = new StaticServer(this.config.publicDir);
    this.server = null;
    this.unsafe = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  }

  mount(controllers) {
    for (const controller of controllers) controller.register(this.router);
    return this;
  }

  listen() {
    this.server = http.createServer((req, res) => this.handle(req, res));
    this.server.requestTimeout = 30000;
    this.server.headersTimeout = 15000;
    this.server.keepAliveTimeout = 5000;
    this.server.maxHeadersCount = 60;
    this.server.on('clientError', (err, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); });
    const port = this.config.int('PORT', 3000);
    const host = this.config.get('HOST', '0.0.0.0');
    return new Promise((resolve) => this.server.listen(port, host, () => resolve({ port, host })));
  }

  resolveLanguage(ctx) {
    const supported = this.i18n.codes();
    const pick = (code) => {
      const c = String(code || '').toLowerCase().slice(0, 2);
      return supported.includes(c) ? c : '';
    };
    const fromQuery = pick(ctx.query.lang);
    if (fromQuery) {
      ctx.setCookie('olho_lang', fromQuery, { maxAge: 86400 * 365, sameSite: 'Lax', secure: this.config.secureCookies });
      return fromQuery;
    }
    return pick(ctx.cookie('olho_lang')) || pick(ctx.user && ctx.user.language) || pick(String(ctx.header('accept-language')).split(',')[0]) || 'pt';
  }

  checkOrigin(ctx) {
    const origin = ctx.header('origin');
    const fetchSite = ctx.header('sec-fetch-site');
    if (fetchSite && !['same-origin', 'none'].includes(fetchSite)) return false;
    if (origin) {
      try { return new URL(origin).host === ctx.header('host'); } catch (e) { return false; }
    }
    return true;
  }

  async handle(req, res) {
    const ctx = new HttpContext(req, res, this);
    this.headers.apply(res);
    try {
      const v1 = ctx.path.startsWith('/api/v1/');
      if (v1) {
        ctx.res.setHeader('Access-Control-Allow-Origin', '*');
        ctx.res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
        ctx.res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        ctx.res.setHeader('Access-Control-Max-Age', '86400');
        if (ctx.method === 'OPTIONS') { ctx.noContent(); return; }
      }
      if (!['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(ctx.method)) throw new AppError(405, 'metodo', 'Metodo nao permitido');
      if (this.static.restricted(ctx.path)) {
        const early = this.sessions.load(ctx);
        if (!early || !['admin', 'moderador'].includes(early.user.role)) throw new AppError(404, 'nao_encontrado', 'Pagina nao encontrada');
      }
      if (this.static.serve(ctx)) return;
      ctx.limit('geral', 900, 60000);
      const loaded = this.sessions.load(ctx);
      if (loaded) { ctx.user = loaded.user; ctx.session = loaded.session; }
      ctx.lang = this.resolveLanguage(ctx);
      const route = this.router.match(ctx.method, ctx.path);
      if (!route) throw new AppError(404, 'nao_encontrado', 'Pagina nao encontrada');
      ctx.params = route.params;
      if (this.unsafe.has(ctx.method)) this.durable(res);
      if (this.unsafe.has(ctx.method) && v1) await ctx.readBody();
      else if (this.unsafe.has(ctx.method)) {
        if (!this.checkOrigin(ctx)) throw new AppError(403, 'origem', 'Origem do pedido nao permitida');
        if (!this.sessions.verifyCsrf(ctx)) throw new AppError(403, 'csrf', 'Token de seguranca invalido. Recarregue a pagina.');
        await ctx.readBody();
      }
      for (const handler of route.handlers) {
        await handler(ctx);
        if (ctx.sent) break;
      }
      if (!ctx.sent) ctx.noContent();
    } catch (err) {
      this.fail(ctx, err);
    }
  }

  durable(res) {
    const writeHead = res.writeHead.bind(res);
    const end = res.end.bind(res);
    let head = null;
    let done = false;
    const write = res.write.bind(res);
    let streaming = false;
    res.writeHead = (...args) => { head = args; return res; };
    res.write = (...args) => {
      if (!streaming && head) writeHead(...head);
      streaming = true;
      return write(...args);
    };
    res.end = (...args) => {
      if (done) return res;
      done = true;
      const refuse = () => {
        if (streaming) { end(); return; }
        const body = JSON.stringify({ ok: false, erro: { codigo: 'gravacao', mensagem: 'Os dados nao foram gravados na base de dados. Tente novamente.' } });
        writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
        end(body);
      };
      Promise.resolve(this.db.commit()).then((failed) => {
        if (failed && failed.length) { refuse(); return; }
        if (head && !streaming) writeHead(...head);
        end(...args);
      }, refuse);
      return res;
    };
  }

  fail(ctx, err) {
    if (ctx.sent || ctx.res.headersSent) { ctx.res.end(); return; }
    const known = err instanceof AppError;
    const status = known ? err.status : 500;
    if (!known) this.logger.error('http', `${ctx.method} ${ctx.path}: ${err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err}`);
    const message = known ? err.message : 'Ocorreu um erro interno. Tente novamente.';
    if (err.retryAfter) ctx.res.setHeader('Retry-After', String(err.retryAfter));
    const wantsJson = ctx.isApi || ctx.header('accept').includes('application/json') && !ctx.header('accept').includes('text/html');
    if (wantsJson) {
      ctx.json({ ok: false, erro: { codigo: known ? err.code : 'interno', mensagem: message, campos: known ? err.fields : null } }, status);
      return;
    }
    try {
      ctx.html(this.views.render('erro', { status, message, title: status === 404 ? this.i18n.t(ctx.lang, 'erro.404') : this.i18n.t(ctx.lang, 'erro.geral'), page: this.pageData ? this.pageData(ctx, { title: String(status) }) : {} }, ctx.lang), status);
    } catch (e) {
      ctx.text(message, 'text/plain', status);
    }
  }

  async close() {
    if (this.server) await new Promise((r) => this.server.close(r));
  }
}

module.exports = Application;
