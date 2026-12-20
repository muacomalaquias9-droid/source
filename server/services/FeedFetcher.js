'use strict';
const http = require('node:http');
const https = require('node:https');
const zlib = require('node:zlib');
const { AppError } = require('../core/Errors');

class FeedFetcher {
  constructor(ssrf, config) {
    this.ssrf = ssrf;
    this.config = config;
    this.maxBytes = 2 * 1024 * 1024;
    this.agent = 'OOlhoBot/1.0 (+' + config.siteUrl + '; monitorizacao de feeds autorizados)';
  }

  async get(rawUrl, options) {
    const o = options || {};
    let url = rawUrl;
    for (let hop = 0; hop <= 3; hop++) {
      const target = await this.ssrf.resolve(url);
      const res = await this.request(target, o);
      if ([301, 302, 303, 307, 308].includes(res.status) && res.headers.location) { url = new URL(res.headers.location, target.url).toString(); continue; }
      return res;
    }
    throw new AppError(502, 'redirecionamentos', 'Demasiados redirecionamentos');
  }

  request(target, o) {
    return new Promise((resolve, reject) => {
      const lib = target.url.protocol === 'https:' ? https : http;
      const headers = { 'User-Agent': this.agent, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.8, */*;q=0.5', 'Accept-Encoding': 'gzip, deflate' };
      if (o.etag) headers['If-None-Match'] = o.etag;
      if (o.lastModified) headers['If-Modified-Since'] = o.lastModified;
      if (o.authorization) headers.Authorization = o.authorization;
      const req = lib.request({ protocol: target.url.protocol, hostname: target.url.hostname, port: target.url.port || undefined, path: target.url.pathname + target.url.search, method: 'GET', headers, timeout: 12000, lookup: (host, opts, cb) => (opts && opts.all ? cb(null, [{ address: target.address, family: target.family }]) : cb(null, target.address, target.family)), servername: target.url.hostname }, (res) => {
        const chunks = [];
        let size = 0;
        const enc = String(res.headers['content-encoding'] || '');
        const stream = enc === 'gzip' ? res.pipe(zlib.createGunzip()) : enc === 'deflate' ? res.pipe(zlib.createInflate()) : res;
        stream.on('data', (c) => { size += c.length; if (size > this.maxBytes) { req.destroy(new AppError(502, 'resposta_grande', 'Resposta demasiado grande')); return; } chunks.push(c); });
        stream.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
        stream.on('error', reject);
      });
      req.on('timeout', () => req.destroy(new AppError(504, 'tempo_limite', 'Tempo limite excedido')));
      req.on('error', reject);
      req.end();
    });
  }
}

module.exports = FeedFetcher;
