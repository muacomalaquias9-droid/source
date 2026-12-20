'use strict';

class Text {
  static strip(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  static slugify(value, max) {
    const base = Text.strip(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return base.slice(0, max || 90).replace(/-+$/, '') || 'sem-titulo';
  }

  static escape(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/`/g, '&#96;');
  }

  static clean(value, max) {
    const text = String(value === undefined || value === null ? '' : value)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
      .normalize('NFC').replace(/\s+/g, ' ').trim();
    return max ? text.slice(0, max) : text;
  }

  static multiline(value, max) {
    const text = String(value === undefined || value === null ? '' : value)
      .replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
      .normalize('NFC').trim();
    return max ? text.slice(0, max) : text;
  }

  static truncate(value, length) {
    const text = String(value || '');
    if (text.length <= length) return text;
    const cut = text.slice(0, length - 1);
    return cut.slice(0, Math.max(cut.lastIndexOf(' '), length - 20)).replace(/[,;:\s.]+$/, '') + '\u2026';
  }

  static stripTags(html) {
    return Text.decodeEntities(String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  }

  static decodeEntities(value) {
    const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', laquo: '\u00ab', raquo: '\u00bb', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c' };
    return String(value).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') {
        const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : '';
      }
      return named[e.toLowerCase()] !== undefined ? named[e.toLowerCase()] : m;
    });
  }

  static words(value) {
    return (String(value || '').match(/[\p{L}\p{N}]+/gu) || []).length;
  }

  static readingMinutes(value) {
    return Math.max(1, Math.round(Text.words(value) / 210));
  }

  static safeUrl(value) {
    try {
      const url = new URL(String(value || '').trim());
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
      return url.toString();
    } catch (e) {
      return '';
    }
  }

  static formatDate(iso, lang) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat(lang || 'pt', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(iso));
    } catch (e) {
      return String(iso).slice(0, 10);
    }
  }

  static day(date) {
    return (date || new Date()).toISOString().slice(0, 10);
  }
}

module.exports = Text;
