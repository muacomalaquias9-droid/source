'use strict';
const http = require('node:http');
const https = require('node:https');

class KvClient {
  constructor(url, token) {
    this.base = String(url).replace(/\/+$/, '');
    this.token = token;
    this.timeout = 8000;
  }

  static fromConfig(config) {
    const env = config.values || {};
    const find = (suffixes) => {
      const names = Object.keys(env).filter((k) => suffixes.some((x) => k === x || k.endsWith('_' + x)) && env[k]);
      names.sort((x, y) => x.length - y.length);
      return names.length ? String(env[names[0]]).trim() : '';
    };
    let url = find(['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL', 'REDIS_REST_URL']);
    const token = find(['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN', 'REDIS_REST_TOKEN']);
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    return url && token ? new KvClient(url, token) : null;
  }

  post(path, payload) {
    const body = Buffer.from(JSON.stringify(payload));
    const u = new URL(this.base + path);
    const lib = u.protocol === 'http:' ? http : https;
    return new Promise((resolve, reject) => {
      const req = lib.request(u, { method: 'POST', timeout: this.timeout, headers: { Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json', 'Content-Length': body.length } }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json;
          try { json = JSON.parse(text); } catch (e) { reject(new Error('resposta invalida da base de dados (' + res.statusCode + ')')); return; }
          if (res.statusCode >= 400) { reject(new Error('base de dados: ' + (json.error || res.statusCode))); return; }
          resolve(json);
        });
      });
      req.on('timeout', () => req.destroy(new Error('tempo excedido na base de dados')));
      req.on('error', reject);
      req.end(body);
    });
  }

  async retry(fn) {
    let last;
    for (let i = 0; i < 3; i++) {
      try { return await fn(); } catch (e) { last = e; await new Promise((r) => setTimeout(r, 80 * (i + 1))); }
    }
    throw last;
  }

  async command(args) {
    const json = await this.retry(() => this.post('', args));
    if (json.error) throw new Error('base de dados: ' + json.error);
    return json.result;
  }

  async pipeline(commands) {
    if (!commands.length) return [];
    const rows = await this.retry(() => this.post('/pipeline', commands));
    return rows.map((r) => { if (r.error) throw new Error('base de dados: ' + r.error); return r.result; });
  }
}

module.exports = KvClient;
