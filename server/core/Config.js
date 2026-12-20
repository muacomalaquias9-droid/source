'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');

class Config {
  constructor(root) {
    this.root = root;
    this.values = {};
    this.load();
  }

  load() {
    const env = { ...process.env };
    const file = path.join(this.root, '.env');
    if (fs.existsSync(file)) {
      for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (m && !(m[1] in process.env)) env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
      }
    }
    this.values = env;
    this.serverless = !!env.VERCEL || ['1', 'true'].includes(String(env.OLHO_SERVERLESS || '').toLowerCase());
    if (this.serverless) env.CONFIAR_PROXY = env.CONFIAR_PROXY || '1';
    this.dataDir = this.serverless ? path.join(os.tmpdir(), 'olho') : path.resolve(this.root, env.DATA_DIR || 'data');
    this.publicDir = path.join(this.root, 'public');
    this.viewsDir = path.join(this.root, 'server', 'views');
    fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
  }

  get(key, fallback) {
    const v = this.values[key];
    return v === undefined || v === '' ? fallback : v;
  }

  int(key, fallback) {
    const n = parseInt(this.get(key, ''), 10);
    return Number.isFinite(n) ? n : fallback;
  }

  bool(key, fallback) {
    const v = this.get(key, undefined);
    if (v === undefined) return fallback;
    return ['1', 'true', 'sim', 'yes'].includes(String(v).toLowerCase());
  }

  masterKey() {
    const fromEnv = this.get('OLHO_CHAVE', '');
    if (/^[0-9a-f]{64}$/i.test(fromEnv)) return Buffer.from(fromEnv, 'hex');
    if (this.serverless) throw new Error('OLHO_CHAVE em falta: defina 64 caracteres hexadecimais nas variaveis de ambiente da Vercel');
    const file = path.join(this.dataDir, '.chave');
    if (fs.existsSync(file)) return Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex');
    const key = crypto.randomBytes(32);
    fs.writeFileSync(file, key.toString('hex'), { mode: 0o600 });
    return key;
  }

  get siteUrl() {
    if (!this.values.SITE_URL && this.values.VERCEL_PROJECT_PRODUCTION_URL) return 'https://' + this.values.VERCEL_PROJECT_PRODUCTION_URL;
    return String(this.get('SITE_URL', 'http://localhost:' + this.int('PORT', 3000))).replace(/\/+$/, '');
  }

  get secureCookies() {
    return this.siteUrl.startsWith('https://') || this.bool('COOKIE_SECURE', false);
  }
}

module.exports = Config;
