'use strict';
const net = require('node:net');
const tls = require('node:tls');
const crypto = require('node:crypto');

class SmtpClient {
  constructor(opts) {
    this.opts = opts;
    this.buffer = '';
    this.waiting = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const { host, port, secure } = this.opts;
      const socket = secure ? tls.connect({ host, port, servername: host }, () => resolve(socket)) : net.connect({ host, port }, () => resolve(socket));
      socket.setTimeout(20000, () => socket.destroy(new Error('tempo limite SMTP')));
      socket.on('error', reject);
    });
  }

  attach(socket) {
    this.socket = socket;
    socket.removeAllListeners('data');
    socket.on('data', (d) => { this.buffer += d.toString('utf8'); this.flush(); });
    socket.on('error', (e) => { if (this.waiting) { this.waiting.reject(e); this.waiting = null; } });
    socket.on('close', () => { if (this.waiting) { this.waiting.reject(new Error('ligacao SMTP fechada')); this.waiting = null; } });
  }

  flush() {
    if (!this.waiting) return;
    const lines = this.buffer.split('\r\n');
    if (lines.length < 2) return;
    const complete = lines.slice(0, -1);
    const last = complete[complete.length - 1];
    if (!/^\d{3} /.test(last) && !/^\d{3}$/.test(last)) return;
    this.buffer = lines[lines.length - 1];
    const w = this.waiting;
    this.waiting = null;
    w.resolve({ code: Number(last.slice(0, 3)), lines: complete });
  }

  read() {
    return new Promise((resolve, reject) => { this.waiting = { resolve, reject }; this.flush(); });
  }

  async cmd(line, expect) {
    const pending = this.read();
    if (line !== null) this.socket.write(line + '\r\n');
    const res = await pending;
    if (!expect.includes(res.code)) throw new Error('SMTP ' + res.code + ': ' + res.lines[res.lines.length - 1].slice(4));
    return res;
  }

  clean(v) {
    return String(v).replace(/[\r\n]+/g, ' ').trim();
  }

  address(v) {
    const m = String(v).match(/<([^>]+)>/);
    return this.clean(m ? m[1] : v);
  }

  b64(s) {
    return Buffer.from(s, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n');
  }

  build(msg) {
    const boundary = 'olho_' + crypto.randomBytes(12).toString('hex');
    const domain = this.address(this.opts.from).split('@')[1] || 'localhost';
    const id = '<' + crypto.randomBytes(12).toString('hex') + '@' + domain + '>';
    const headers = [
      'From: ' + this.clean(this.opts.from), 'To: ' + this.clean(msg.to), 'Subject: =?UTF-8?B?' + Buffer.from(this.clean(msg.subject)).toString('base64') + '?=',
      'Date: ' + new Date().toUTCString(), 'Message-ID: ' + id, 'MIME-Version: 1.0', 'Content-Type: multipart/alternative; boundary="' + boundary + '"',
      ...(msg.unsubscribe ? ['List-Unsubscribe: <' + this.clean(msg.unsubscribe) + '>'] : [])
    ];
    const part = (type, body) => '--' + boundary + '\r\nContent-Type: ' + type + '; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + this.b64(body) + '\r\n';
    const raw = headers.join('\r\n') + '\r\n\r\n' + part('text/plain', msg.text || '') + part('text/html', msg.html || '') + '--' + boundary + '--\r\n';
    return { id, data: raw.replace(/^\./gm, '..') };
  }

  async send(msg) {
    let socket = await this.connect();
    try {
      this.attach(socket);
      await this.cmd(null, [220]);
      const hello = this.opts.hostname || 'localhost';
      let ehlo = await this.cmd('EHLO ' + hello, [250]);
      if (!this.opts.secure && ehlo.lines.some((l) => /STARTTLS/i.test(l))) {
        await this.cmd('STARTTLS', [220]);
        socket = tls.connect({ socket, servername: this.opts.host });
        await new Promise((res, rej) => { socket.once('secureConnect', res); socket.once('error', rej); });
        this.buffer = '';
        this.attach(socket);
        ehlo = await this.cmd('EHLO ' + hello, [250]);
      } else if (!this.opts.secure && this.opts.user) {
        throw new Error('servidor sem STARTTLS: autenticacao recusada por seguranca');
      }
      if (this.opts.user) await this.cmd('AUTH PLAIN ' + Buffer.from('\0' + this.opts.user + '\0' + this.opts.pass).toString('base64'), [235]);
      await this.cmd('MAIL FROM:<' + this.address(this.opts.from) + '>', [250]);
      await this.cmd('RCPT TO:<' + this.address(msg.to) + '>', [250, 251]);
      await this.cmd('DATA', [354]);
      const built = this.build(msg);
      await this.cmd(built.data + '\r\n.', [250]);
      await this.cmd('QUIT', [221]).catch(() => {});
      return { messageId: built.id };
    } finally {
      socket.destroy();
    }
  }
}

module.exports = SmtpClient;
