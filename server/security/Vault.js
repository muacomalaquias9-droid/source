'use strict';
const crypto = require('node:crypto');

class Vault {
  constructor(key) {
    this.key = key;
    this.macKey = crypto.createHmac('sha256', key).update('olho-mac').digest();
    this.dataKey = crypto.createHmac('sha256', key).update('olho-data').digest();
  }

  encrypt(buffer) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.dataKey, iv);
    const body = Buffer.concat([cipher.update(buffer), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]);
  }

  decrypt(buffer) {
    const iv = buffer.subarray(0, 12);
    const tag = buffer.subarray(12, 28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.dataKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]);
  }

  encryptText(text) {
    return this.encrypt(Buffer.from(String(text), 'utf8')).toString('base64url');
  }

  decryptText(value) {
    try { return this.decrypt(Buffer.from(String(value), 'base64url')).toString('utf8'); } catch (e) { return ''; }
  }

  sha256(value) {
    return crypto.createHash('sha256').update(String(value)).digest('hex');
  }

  hmac(value) {
    return crypto.createHmac('sha256', this.macKey).update(String(value)).digest('base64url');
  }

  sign(value) {
    return value + '.' + this.hmac(value);
  }

  unsign(signed) {
    const s = String(signed || '');
    const i = s.lastIndexOf('.');
    if (i < 1) return null;
    const value = s.slice(0, i);
    return this.safeEqual(this.hmac(value), s.slice(i + 1)) ? value : null;
  }

  safeEqual(a, b) {
    const x = Buffer.from(String(a));
    const y = Buffer.from(String(b));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
  }

  token(bytes) {
    return crypto.randomBytes(bytes || 32).toString('base64url');
  }

  digits(length) {
    let out = '';
    while (out.length < length) out += crypto.randomInt(0, 10);
    return out.replace(/^0/, '1');
  }
}

module.exports = Vault;
