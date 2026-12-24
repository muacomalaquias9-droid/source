'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const css = (names) => names.map((n) => 'css/' + n + '.css');
const js = (names) => names.map((n) => 'js/' + n + '.js');

const SETS = {
  'e1': { type: 'css', files: css(['portal']) },
  'm1': { type: 'js', files: js(['portal/Portal', 'portal/Social']) },
  'm2': { type: 'js', files: js(['portal/Entrar']) },
  'e2': { type: 'css', files: css(['base', 'components', 'glass', 'splash', 'ia']) },
  'm3': { type: 'js', files: js(['core/Api', 'core/I18n', 'core/Theme', 'core/Toast', 'core/Realtime', 'site/Shell', 'site/Lens', 'site/Nav', 'site/Search', 'site/ChatApp', 'site/Beacon', 'site/Forms', 'site/Comments', 'site/Article', 'site/Account', 'site/Feed', 'site/main']) },
  'x1': { type: 'css', staff: true, files: css(['base', 'components', 'admin']) },
  'x2': { type: 'js', staff: true, files: js(['core/Api', 'core/Theme', 'core/Toast', 'core/Realtime', 'admin/Dom', 'admin/Modal', 'admin/Charts', 'admin/views/BaseView', 'admin/views/DashboardView', 'admin/views/ArticlesView', 'admin/BlockEditor', 'admin/views/EditorView', 'admin/views/TeamView', 'admin/views/ApiView', 'admin/views/AiView', 'admin/views/SourcesView', 'admin/views/NewsletterView', 'admin/views/MediaView', 'admin/views/AnalyticsView', 'admin/views/CategoriesView', 'admin/views/SettingsView', 'admin/views/LanguagesView', 'admin/views/BackupsView', 'admin/views/AuditView', 'admin/App']) }
};

class StaticServer {
  constructor(publicDir) {
    this.root = path.resolve(publicDir);
    this.bundles = new Map();
    this.version = '0';
    this.cache = new Map();
    this.types = {
      '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
      '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
      '.woff2': 'font/woff2', '.otf': 'font/otf', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.json': 'application/json; charset=utf-8',
      '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
    };
    this.prefixes = ['/icones/', '/fontes/', '/img/', '/ilustracoes/'];
    this.roots = new Set(['/favicon.svg', '/manifest.webmanifest', '/logo.svg', '/logo-claro.svg', '/apple-touch-icon.png']);
    this.build();
    StaticServer.current = this;
  }

  build() {
    const hash = crypto.createHash('sha1');
    for (const [name, set] of Object.entries(SETS)) {
      const raw = Buffer.from(set.files.map((f) => fs.readFileSync(path.join(this.root, f), 'utf8')).join(set.type === 'js' ? '\n;\n' : '\n'));
      hash.update(raw);
      this.bundles.set('/b/' + name, { raw, gz: zlib.gzipSync(raw, { level: 9 }), staff: !!set.staff, type: set.type === 'js' ? this.types['.js'] : this.types['.css'] });
    }
    this.version = hash.digest('hex').slice(0, 10);
  }

  restricted(urlPath) {
    const b = this.bundles.get(urlPath);
    return !!b && b.staff;
  }

  serveBundle(ctx) {
    const b = this.bundles.get(ctx.path);
    if (!b) return false;
    const headers = { 'Content-Type': b.type, 'Cache-Control': b.staff ? 'private, no-store' : 'public, max-age=31536000, immutable', Vary: 'Accept-Encoding' };
    if (/\bgzip\b/.test(ctx.header('accept-encoding'))) {
      ctx.sent = true;
      ctx.res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': b.gz.length });
      ctx.res.end(ctx.method === 'HEAD' ? undefined : b.gz);
    } else ctx.send(200, headers, b.raw);
    return true;
  }

  handles(urlPath) {
    return this.roots.has(urlPath) || this.prefixes.some((p) => urlPath.startsWith(p));
  }

  serve(ctx) {
    if (!['GET', 'HEAD'].includes(ctx.method)) return false;
    if (ctx.path.startsWith('/b/')) return this.serveBundle(ctx);
    if (!this.handles(ctx.path)) return false;
    const file = path.resolve(this.root, '.' + ctx.path);
    const ext = path.extname(file).toLowerCase();
    if (!file.startsWith(this.root + path.sep) || !this.types[ext] || ctx.path.includes('\0')) {
      ctx.text('Nao encontrado', 'text/plain', 404);
      return true;
    }
    let stat;
    try { stat = fs.statSync(file); } catch (e) { ctx.text('Nao encontrado', 'text/plain', 404); return true; }
    if (!stat.isFile()) { ctx.text('Nao encontrado', 'text/plain', 404); return true; }
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const headers = { 'Content-Type': this.types[ext], ETag: etag, 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' };
    if (ctx.header('if-none-match') === etag) { ctx.send(304, headers, ''); return true; }
    let body = this.cache.get(file);
    if (!body || body.etag !== etag) {
      const raw = fs.readFileSync(file);
      body = { etag, raw, gz: /css|javascript|svg|json|manifest/.test(this.types[ext]) && raw.length > 800 ? zlib.gzipSync(raw) : null };
      this.cache.set(file, body);
    }
    if (body.gz && /\bgzip\b/.test(ctx.header('accept-encoding'))) {
      ctx.sent = true;
      ctx.res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding', 'Content-Length': body.gz.length });
      ctx.res.end(ctx.method === 'HEAD' ? undefined : body.gz);
    } else {
      ctx.send(200, headers, body.raw);
    }
    return true;
  }
}

StaticServer.current = null;
module.exports = StaticServer;
