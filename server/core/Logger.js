'use strict';
const fs = require('node:fs');
const path = require('node:path');

class Logger {
  constructor(dir, level, stdoutOnly) {
    this.dir = path.join(dir, 'logs');
    this.stdoutOnly = !!stdoutOnly;
    if (!this.stdoutOnly) fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    this.levels = { debug: 10, info: 20, aviso: 30, erro: 40 };
    this.min = this.levels[level] || this.levels.info;
  }

  write(level, scope, message, extra) {
    if (this.levels[level] < this.min) return;
    const line = JSON.stringify({ t: new Date().toISOString(), n: level, c: scope, m: this.redact(String(message)), x: extra === undefined ? undefined : this.redact(JSON.stringify(extra)) });
    const day = new Date().toISOString().slice(0, 10);
    if (!this.stdoutOnly) fs.appendFile(path.join(this.dir, 'app-' + day + '.log'), line + '\n', () => {});
    if (level !== 'debug') console.log(this.stdoutOnly ? line : `[${level}] ${scope}: ${this.redact(String(message))}`);
  }

  redact(text) {
    return text.replace(/(senha|password|pass|token|secret|chave|authorization)("?\s*[:=]\s*"?)[^"&\s,}]+/gi, '$1$2***');
  }

  debug(scope, message, extra) { this.write('debug', scope, message, extra); }
  info(scope, message, extra) { this.write('info', scope, message, extra); }
  warn(scope, message, extra) { this.write('aviso', scope, message, extra); }
  error(scope, message, extra) { this.write('erro', scope, message, extra); }

  tail(lines) {
    if (this.stdoutOnly) return [];
    const day = new Date().toISOString().slice(0, 10);
    const file = path.join(this.dir, 'app-' + day + '.log');
    if (!fs.existsSync(file)) return [];
    return fs.readFileSync(file, 'utf8').trim().split('\n').slice(-lines).map((l) => { try { return JSON.parse(l); } catch (e) { return { m: l }; } });
  }
}

module.exports = Logger;
