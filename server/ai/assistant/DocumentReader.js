'use strict';
const zlib = require('node:zlib');
const Text = require('../../core/Text');

class DocumentReader {
  constructor() {
    this.textExt = new Set(['txt', 'md', 'csv', 'json', 'log', 'xml', 'html', 'htm', 'js', 'ts', 'py', 'java', 'c', 'cpp', 'css', 'sql', 'yml', 'yaml', 'ini', 'tsv', 'rtf']);
    this.imageMagic = [['image/png', [0x89, 0x50, 0x4e, 0x47]], ['image/jpeg', [0xff, 0xd8, 0xff]], ['image/webp', [0x52, 0x49, 0x46, 0x46]], ['image/gif', [0x47, 0x49, 0x46, 0x38]]];
  }

  ext(name) {
    return (String(name).split('.').pop() || '').toLowerCase();
  }

  imageType(buf) {
    for (const [mime, sig] of this.imageMagic) if (sig.every((b, i) => buf[i] === b)) return mime;
    return '';
  }

  zipEntries(buf) {
    const out = new Map();
    let end = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
    if (end < 0) return out;
    let p = buf.readUInt32LE(end + 16);
    const count = buf.readUInt16LE(end + 10);
    for (let n = 0; n < count && p + 46 <= buf.length && buf.readUInt32LE(p) === 0x02014b50; n++) {
      const method = buf.readUInt16LE(p + 10);
      const csize = buf.readUInt32LE(p + 20);
      const nlen = buf.readUInt16LE(p + 28);
      const xlen = buf.readUInt16LE(p + 30);
      const clen = buf.readUInt16LE(p + 32);
      const off = buf.readUInt32LE(p + 42);
      const name = buf.toString('utf8', p + 46, p + 46 + nlen);
      p += 46 + nlen + xlen + clen;
      if (!/^word\/(document|header\d|footnotes)\.xml$/.test(name)) continue;
      const lh = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
      const data = buf.subarray(lh, lh + csize);
      try { out.set(name, method === 8 ? zlib.inflateRawSync(data, { maxOutputLength: 20e6 }) : data); } catch (e) { /* ignorado */ }
    }
    return out;
  }

  docx(buf) {
    const doc = this.zipEntries(buf).get('word/document.xml');
    if (!doc) return '';
    return Text.decodeEntities(doc.toString('utf8').replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, ' ').replace(/<w:br\/>/g, '\n').replace(/<[^>]+>/g, ''));
  }

  pdfString(raw) {
    return raw.replace(/\\([nrtbf()\\])/g, (m, c) => ({ n: '\n', r: '', t: ' ', b: '', f: '' }[c] ?? c)).replace(/\\(\d{3})/g, (m, o) => String.fromCharCode(parseInt(o, 8)));
  }

  pdf(buf) {
    const text = [];
    const latin = buf.toString('latin1');
    const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let m;
    while ((m = re.exec(latin))) {
      let data = Buffer.from(m[1], 'latin1');
      try { data = zlib.inflateSync(data, { maxOutputLength: 30e6 }); } catch (e) { /* sem compressao */ }
      const s = data.toString('latin1');
      if (!/BT[\s\S]*ET/.test(s)) continue;
      const parts = [];
      const op = /\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^)\\]|\\.)*)\)\s*(?:Tj|'|")|T\*|\bET\b/g;
      let t;
      while ((t = op.exec(s))) {
        if (t[1] !== undefined) parts.push([...t[1].matchAll(/\(((?:[^)\\]|\\.)*)\)|(-?\d+(?:\.\d+)?)/g)].map((x) => (x[1] !== undefined ? this.pdfString(x[1]) : Number(x[2]) < -250 ? ' ' : '')).join(''));
        else if (t[2] !== undefined) parts.push(this.pdfString(t[2]));
        else parts.push('\n');
      }
      text.push(parts.join(''));
    }
    return Buffer.from(text.join('\n'), 'latin1').toString('utf8').includes('\ufffd') ? text.join('\n') : Buffer.from(text.join('\n'), 'latin1').toString('utf8');
  }

  read(name, buf) {
    const ext = this.ext(name);
    const image = this.imageType(buf);
    if (image) return { kind: 'imagem', mime: image, text: '' };
    let text = '';
    if (ext === 'docx') text = this.docx(buf);
    else if (ext === 'pdf' || buf.subarray(0, 5).toString() === '%PDF-') text = this.pdf(buf);
    else if (this.textExt.has(ext) || !buf.subarray(0, 4000).includes(0)) text = buf.toString('utf8');
    else return { kind: 'binario', mime: 'application/octet-stream', text: '' };
    if (ext === 'html' || ext === 'htm' || ext === 'xml') text = Text.decodeEntities(text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '));
    text = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    return { kind: 'documento', mime: 'text/plain', text: text.slice(0, 120000) };
  }
}

module.exports = DocumentReader;
