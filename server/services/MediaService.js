'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ValidationError, NotFoundError, ConflictError } = require('../core/Errors');
const Text = require('../core/Text');

class MediaService {
  constructor(deps) {
    Object.assign(this, deps);
    this.dir = path.join(this.config.dataDir, 'uploads');
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    this.maxBytes = this.config.int('UPLOAD_MAX_MB', 8) * 1024 * 1024;
  }

  sniff(buf) {
    if (buf.length > 12 && buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return { ext: 'png', mime: 'image/png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length - 9) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { ext: 'jpg', mime: 'image/jpeg', height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        i += 2 + buf.readUInt16BE(i + 2);
      }
      return { ext: 'jpg', mime: 'image/jpeg', width: 0, height: 0 };
    }
    if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp', width: 0, height: 0 };
    if (buf.toString('latin1', 0, 3) === 'GIF') return { ext: 'gif', mime: 'image/gif', width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    if (buf.toString('latin1', 4, 8) === 'ftyp') return { ext: 'mp4', mime: 'video/mp4', width: 0, height: 0 };
    return null;
  }

  async upload(ctx) {
    ctx.limit('upload', 40, 600000);
    const declared = Number(ctx.header('content-length')) || 0;
    if (declared > this.maxBytes) throw new ValidationError({ file: 'ficheiro demasiado grande (maximo ' + this.maxBytes / 1048576 + ' MB)' });
    const buf = await ctx.readRaw(this.maxBytes);
    const info = this.sniff(buf);
    if (!buf.length || !info) throw new ValidationError({ file: 'formato nao suportado (PNG, JPG, WEBP, GIF ou MP4)' });
    const hash = crypto.createHash('sha256').update(buf).digest('hex');
    const dupe = this.db.media.find({ hash })[0];
    if (dupe) return dupe;
    const storedName = crypto.randomBytes(12).toString('hex') + '.' + info.ext;
    fs.writeFileSync(path.join(this.dir, storedName), buf, { mode: 0o600 });
    let filename = 'upload.' + info.ext;
    try { filename = Text.clean(decodeURIComponent(ctx.header('x-nome') || filename), 120).replace(/[^\p{L}\p{N} ._-]/gu, '') || filename; } catch (e) { /* nome por omissao */ }
    const kind = ['imagem', 'capa', 'galeria', 'autor', 'grafico'].includes(ctx.query.tipo) ? ctx.query.tipo : info.mime.startsWith('video') ? 'video' : 'imagem';
    const media = this.db.media.insert({ kind, filename, storedName, mime: info.mime, bytes: buf.length, width: info.width, height: info.height, hash, alt: Text.clean(ctx.query.alt, 250), uploaderId: ctx.user.id });
    this.audit.record(ctx, 'media.upload', media.id, { bytes: buf.length });
    return media;
  }

  embed(ctx, input) {
    const url = Text.safeUrl(input.url);
    const m = url.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/) || url.match(/^https:\/\/vimeo\.com\/(\d+)/);
    if (!m) throw new ValidationError({ url: 'apenas ligacoes do YouTube ou Vimeo' });
    const embedUrl = url.includes('vimeo') ? 'https://player.vimeo.com/video/' + m[1] : 'https://www.youtube-nocookie.com/embed/' + m[1];
    const media = this.db.media.insert({ kind: 'externo', filename: 'video externo', embedUrl, alt: Text.clean(input.alt, 250), caption: Text.clean(input.caption, 400), uploaderId: ctx.user.id });
    this.audit.record(ctx, 'media.embed', media.id);
    return media;
  }

  view(m) {
    return { id: m.id, kind: m.kind, filename: m.filename, url: m.storedName ? '/media/' + m.storedName : '', embedUrl: m.embedUrl, mime: m.mime, bytes: m.bytes, width: m.width, height: m.height, alt: m.alt, caption: m.caption, attribution: m.attribution, gallery: m.gallery, createdAt: m.createdAt, usage: this.usage(m.id).length };
  }

  list(query) {
    const q = Text.clean(query.q, 60).toLowerCase();
    const page = this.db.media.page((m) => (!query.kind || m.kind === query.kind) && (!q || m.filename.toLowerCase().includes(q) || m.alt.toLowerCase().includes(q) || m.caption.toLowerCase().includes(q)), { sort: '-createdAt', page: Number(query.page) || 1, limit: 24 });
    return { ...page, items: page.items.map((m) => this.view(m)) };
  }

  usage(id) {
    return this.db.articles.find((a) => a.coverMediaId === id || (a.body || []).some((b) => b.t === 'img' && b.id === id)).map((a) => ({ id: a.id, title: a.title })).concat(this.db.users.find({ avatarMediaId: id }).map((u) => ({ id: u.id, title: u.name })));
  }

  update(ctx, id, input) {
    const m = this.db.media.update(id, { alt: Text.clean(input.alt, 250), caption: Text.clean(input.caption, 400), attribution: Text.clean(input.attribution, 200), gallery: Text.clean(input.gallery, 80), kind: ['imagem', 'capa', 'galeria', 'video', 'externo', 'autor', 'grafico'].includes(input.kind) ? input.kind : undefined });
    if (!m) throw new NotFoundError();
    return this.view(m);
  }

  remove(ctx, id) {
    const m = this.db.media.get(id);
    if (!m) throw new NotFoundError();
    const used = this.usage(id);
    if (used.length) throw new ConflictError('Ficheiro em uso: ' + used.map((u) => u.title).slice(0, 3).join(', '));
    if (m.storedName) fs.rmSync(path.join(this.dir, m.storedName), { force: true });
    this.db.media.remove(id);
    this.audit.record(ctx, 'media.remover', id, {}, 'aviso');
  }

  file(name) {
    if (!/^[a-f0-9]{24}\.(png|jpg|webp|gif|mp4)$/.test(name)) return null;
    const file = path.join(this.dir, name);
    return fs.existsSync(file) ? file : null;
  }

  stats() {
    const rows = this.db.media.snapshot();
    return { files: rows.length, bytes: rows.reduce((s, m) => s + m.bytes, 0), limitMb: this.maxBytes / 1048576 };
  }
}

module.exports = MediaService;
