'use strict';
const http = require('node:http');

class Client {
  constructor(base) {
    this.base = new URL(base);
    this.jar = {};
    this.csrf = '';
  }

  request(method, path, body, headers) {
    return new Promise((resolve, reject) => {
      const data = body === undefined ? null : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
      const h = Object.assign({ Accept: 'application/json', 'User-Agent': 'olho-tests', Cookie: Object.entries(this.jar).map(([k, v]) => k + '=' + v).join('; '), Origin: this.base.origin }, headers);
      if (this.csrf) h['X-CSRF-Token'] = this.csrf;
      if (data) { h['Content-Length'] = data.length; if (!h['Content-Type']) h['Content-Type'] = 'application/json'; }
      const req = http.request({ host: this.base.hostname, port: this.base.port, method, path, headers: h }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          for (const c of res.headers['set-cookie'] || []) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar[kv.slice(0, i)] = kv.slice(i + 1); }
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try { json = JSON.parse(text); } catch (e) { json = null; }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  async refresh() {
    const r = await this.request('GET', '/api/sessao');
    this.csrf = r.json.csrf;
    return r.json;
  }
}

module.exports = { Client };
