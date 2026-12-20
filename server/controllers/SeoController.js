'use strict';
const fs = require('node:fs');
const BaseController = require('./BaseController');
const { NotFoundError } = require('../core/Errors');

const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

class SeoController extends BaseController {
  register(r) {
    r.get('/sitemap.xml', (ctx) => ctx.text(this.s.seo.sitemap(), 'application/xml'));
    r.get('/robots.txt', (ctx) => ctx.text(this.s.seo.robots(), 'text/plain'));
    r.get('/rss.xml', (ctx) => ctx.text(this.s.seo.rss(), 'application/rss+xml'));
    r.get('/ilustracao/:file', (ctx) => this.illustration(ctx));
    r.get('/media/:file', (ctx) => this.media(ctx));
    r.get('/t/o/:file', (ctx) => this.open(ctx));
    r.get('/t/c/:id', (ctx) => this.click(ctx));
  }

  illustration(ctx) {
    const m = ctx.params.file.match(/^([a-z]+)-([a-z0-9]{1,16})\.svg$/);
    if (!m) throw new NotFoundError();
    ctx.send(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' }, this.s.illustrations.svg(m[1], m[2]));
  }

  async media(ctx) {
    const data = await this.s.media.read(ctx.params.file);
    if (!data) throw new NotFoundError();
    const ext = ctx.params.file.split('.').pop();
    const types = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4' };
    ctx.send(200, { 'Content-Type': types[ext], 'Cache-Control': 'public, max-age=604800, immutable', 'Content-Security-Policy': "default-src 'none'; sandbox" }, data);
  }

  open(ctx) {
    this.s.newsletters.track('open', ctx.params.file.replace(/\.gif$/, ''));
    ctx.send(200, { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store' }, PIXEL);
  }

  click(ctx) {
    const url = this.s.newsletters.track('click', ctx.params.id, ctx.query.u, ctx.query.s);
    if (!url) throw new NotFoundError();
    ctx.redirect(url + (url.startsWith(this.s.config.siteUrl) ? (url.includes('?') ? '&' : '?') + 'origem=newsletter' : ''), 302);
  }
}

module.exports = SeoController;
