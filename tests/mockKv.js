'use strict';
const http = require('node:http');

class MockKv {
  constructor(token) {
    this.token = token || 'tok';
    this.data = new Map();
    this.ttl = new Map();
    this.calls = 0;
    this.server = http.createServer((req, res) => this.handle(req, res));
  }

  run(cmd) {
    this.calls++;
    const [name, key, ...rest] = cmd;
    const op = String(name).toUpperCase();
    if (op === 'GET') return this.data.has(key) ? this.data.get(key) : null;
    if (op === 'SET') { this.data.set(key, String(rest[0])); this.ttl.delete(key); if (String(rest[1]).toUpperCase() === 'EX') this.ttl.set(key, Number(rest[2])); return 'OK'; }
    if (op === 'DEL') { let n = 0; for (const k of [key, ...rest]) if (this.data.delete(k)) n++; return n; }
    if (op === 'EXISTS') return this.data.has(key) ? 1 : 0;
    if (op === 'EXPIRE') { if (!this.data.has(key)) return 0; this.ttl.set(key, Number(rest[0])); return 1; }
    if (op === 'PERSIST') { return this.ttl.delete(key) ? 1 : 0; }
    if (op === 'EVAL') {
      const k = rest[1];
      const expected = rest[2];
      const next = rest[3];
      const cur = this.data.has(k) ? this.data.get(k) : '';
      if (cur !== expected) return 0;
      this.data.set(k, next);
      return 1;
    }
    throw new Error('comando nao suportado ' + op);
  }

  handle(req, res) {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
      if (req.headers.authorization !== 'Bearer ' + this.token) return send(401, { error: 'Unauthorized' });
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { return send(400, { error: 'json' }); }
      const one = (c) => { try { return { result: this.run(c) }; } catch (e) { return { error: e.message }; } };
      if (req.url === '/pipeline') return send(200, body.map(one));
      const r = one(body);
      return send(r.error ? 400 : 200, r);
    });
  }

  start() {
    return new Promise((resolve) => this.server.listen(0, '127.0.0.1', () => resolve('http://127.0.0.1:' + this.server.address().port)));
  }

  stop() { return new Promise((resolve) => this.server.close(resolve)); }
}

module.exports = MockKv;
