'use strict';
const dns = require('node:dns').promises;
const net = require('node:net');
const { AppError } = require('../core/Errors');

class SsrfGuard {
  isPrivate(address) {
    if (net.isIPv4(address)) {
      const [a, b] = address.split('.').map(Number);
      return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
    }
    if (net.isIPv6(address)) {
      const v = address.toLowerCase();
      if (v.startsWith('::ffff:')) return this.isPrivate(v.slice(7));
      return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb');
    }
    return true;
  }

  async resolve(rawUrl) {
    let url;
    try { url = new URL(rawUrl); } catch (e) { throw new AppError(400, 'url_invalida', 'URL invalido'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new AppError(400, 'url_invalida', 'Apenas URLs http/https sem credenciais');
    const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
    if (![80, 443, 8080, 8443].includes(port)) throw new AppError(400, 'porta_bloqueada', 'Porta nao permitida');
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = net.isIP(host) ? [{ address: host, family: net.isIP(host) }] : await dns.lookup(host, { all: true });
    if (!addresses.length) throw new AppError(400, 'dns', 'Dominio sem resolucao');
    for (const a of addresses) if (this.isPrivate(a.address)) throw new AppError(400, 'rede_privada', 'Destino em rede privada bloqueado');
    return { url, address: addresses[0].address, family: addresses[0].family };
  }
}

module.exports = SsrfGuard;
