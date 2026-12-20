'use strict';
const Text = require('./Text');

class ContentFormatter {
  static parse(source) {
    const blocks = [];
    const chunks = Text.multiline(source, 120000).split(/\n{2,}/);
    for (const chunk of chunks) {
      const raw = chunk.trim();
      if (!raw) continue;
      if (raw.startsWith('### ')) blocks.push({ t: 'h3', x: Text.clean(raw.slice(4), 200) });
      else if (raw.startsWith('## ')) blocks.push({ t: 'h2', x: Text.clean(raw.slice(3), 200) });
      else if (/^!\[[a-f0-9]{16}\]/.test(raw)) {
        const m = raw.match(/^!\[([a-f0-9]{16})\](?:\((.*)\))?/s);
        blocks.push({ t: 'img', id: m[1], x: Text.clean(m[2] || '', 300) });
      } else if (raw.startsWith('> ')) {
        const lines = raw.split('\n').map((l) => l.replace(/^>\s?/, ''));
        const by = lines.length > 1 && /^[\u2014-]\s/.test(lines[lines.length - 1]) ? lines.pop().replace(/^[\u2014-]\s/, '') : '';
        blocks.push({ t: 'quote', x: Text.clean(lines.join(' '), 900), by: Text.clean(by, 120) });
      } else if (/^[-*] /.test(raw)) {
        blocks.push({ t: 'ul', items: raw.split('\n').filter((l) => /^[-*] /.test(l)).map((l) => Text.clean(l.slice(2), 500)).slice(0, 40) });
      } else {
        blocks.push({ t: 'p', x: Text.clean(raw.replace(/\n/g, ' '), 6000) });
      }
    }
    return blocks.slice(0, 300);
  }

  static toText(blocks) {
    return (blocks || []).map((b) => {
      switch (b.t) {
        case 'h2': return '## ' + b.x;
        case 'h3': return '### ' + b.x;
        case 'quote': return '> ' + b.x + (b.by ? '\n> \u2014 ' + b.by : '');
        case 'ul': return b.items.map((i) => '- ' + i).join('\n');
        case 'img': return '![' + b.id + '](' + (b.x || '') + ')';
        default: return b.x;
      }
    }).join('\n\n');
  }

  static toPlain(blocks) {
    return (blocks || []).map((b) => (b.t === 'ul' ? b.items.join(' ') : b.t === 'img' ? '' : b.x || '')).join(' ').replace(/\*\*|\[|\]\(https?:[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  }

  static inline(value) {
    let s = Text.escape(value);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, label, url) => {
      const safe = Text.safeUrl(Text.decodeEntities(url));
      return safe ? '<a href="' + Text.escape(safe) + '" target="_blank" rel="noopener noreferrer nofollow">' + label + '</a>' : label;
    });
    return s;
  }

  static toHtml(blocks, resolveMedia) {
    return (blocks || []).map((b) => {
      switch (b.t) {
        case 'h2': return '<h2>' + Text.escape(b.x) + '</h2>';
        case 'h3': return '<h3>' + Text.escape(b.x) + '</h3>';
        case 'quote': return '<blockquote><p>' + ContentFormatter.inline(b.x) + '</p>' + (b.by ? '<cite>' + Text.escape(b.by) + '</cite>' : '') + '</blockquote>';
        case 'ul': return '<ul>' + b.items.map((i) => '<li>' + ContentFormatter.inline(i) + '</li>').join('') + '</ul>';
        case 'img': {
          const media = resolveMedia ? resolveMedia(b.id) : null;
          if (!media) return '';
          return '<figure class="figura"><img src="' + Text.escape(media.url) + '" alt="' + Text.escape(media.alt) + '" loading="lazy" width="' + (media.width || 1200) + '" height="' + (media.height || 675) + '"><figcaption>' + Text.escape(b.x || media.caption) + (media.attribution ? ' <span class="credito">' + Text.escape(media.attribution) + '</span>' : '') + '</figcaption></figure>';
        }
        default: return '<p>' + ContentFormatter.inline(b.x) + '</p>';
      }
    }).join('\n');
  }
}

module.exports = ContentFormatter;
