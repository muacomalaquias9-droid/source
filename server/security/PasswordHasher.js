'use strict';
const crypto = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(crypto.scrypt);

class PasswordHasher {
  constructor() {
    this.params = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
    this.keyLength = 64;
  }

  async hash(password) {
    const salt = crypto.randomBytes(16);
    const derived = await scrypt(String(password), salt, this.keyLength, this.params);
    return ['scrypt', this.params.N, this.params.r, this.params.p, salt.toString('base64'), derived.toString('base64')].join('$');
  }

  async verify(password, stored) {
    const parts = String(stored || '').split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, N, r, p, salt, hash] = parts;
    const expected = Buffer.from(hash, 'base64');
    const derived = await scrypt(String(password), Buffer.from(salt, 'base64'), expected.length, { N: +N, r: +r, p: +p, maxmem: 96 * 1024 * 1024 });
    return crypto.timingSafeEqual(derived, expected);
  }

  async dummy() {
    await scrypt('x', Buffer.alloc(16), this.keyLength, this.params);
  }

  policy(password) {
    const value = String(password || '');
    const errors = [];
    if (value.length < 10) errors.push('minimo 10 caracteres');
    if (value.length > 128) errors.push('maximo 128 caracteres');
    if (!/[a-z]/.test(value) || !/[A-Z]/.test(value)) errors.push('misture maiusculas e minusculas');
    if (!/[0-9]/.test(value)) errors.push('inclua um numero');
    if (!/[^A-Za-z0-9]/.test(value)) errors.push('inclua um simbolo');
    if (/^(.)\1+$/.test(value) || /(password|senha|123456|qwerty|olho)/i.test(value)) errors.push('palavra ou sequencia demasiado comum');
    return errors;
  }
}

module.exports = PasswordHasher;
