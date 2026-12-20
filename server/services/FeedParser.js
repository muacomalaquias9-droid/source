'use strict';
const Text = require('../core/Text');

class FeedParser {
  tag(block, names) {
    for (const name of names) {
      const m = block.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'));
      if (m) return this.unwrap(m[1]);
    }
    return '';
  }

  unwrap(value) {
    return String(value).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
  }

  attr(block, tag, attribute, filter) {
    const re = new RegExp('<' + tag + '\\b([^>]*)/?>', 'gi');
    let m;
    while ((m = re.exec(block))) {
      if (filter && !filter.test(m[1])) continue;
      const a = m[1].match(new RegExp(attribute + '\\s*=\\s*["\']([^"\']*)["\']', 'i'));
      if (a) return Text.decodeEntities(a[1]);
    }
    return '';
  }

  parse(xml) {
    const source = String(xml || '');
    const isAtom = /<feed[\s>]/i.test(source) && !/<rss[\s>]/i.test(source);
    const blocks = source.match(isAtom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi) || [];
    const out = [];
    for (const block of blocks.slice(0, 200)) {
      const title = Text.stripTags(this.tag(block, ['title']));
      let link = isAtom ? this.attr(block, 'link', 'href', /rel\s*=\s*["']alternate["']|^(?!.*rel)/i) || this.attr(block, 'link', 'href') : Text.decodeEntities(this.tag(block, ['link'])).trim();
      if (!link) link = Text.decodeEntities(this.tag(block, ['guid', 'id'])).trim();
      const date = this.tag(block, ['pubDate', 'published', 'updated', 'dc:date']);
      const desc = this.tag(block, ['description', 'summary', 'content:encoded', 'content']);
      const parsed = date ? new Date(date) : null;
      out.push({
        title,
        link: Text.safeUrl(link),
        guid: this.tag(block, ['guid', 'id']),
        published: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : '',
        excerpt: Text.truncate(Text.stripTags(desc), 400),
        author: Text.stripTags(this.tag(block, ['dc:creator', 'author', 'name'])).slice(0, 120),
        categories: (block.match(/<category[^>]*>([\s\S]*?)<\/category>/gi) || []).map((c) => Text.stripTags(this.unwrap(c.replace(/<\/?category[^>]*>/gi, '')))).slice(0, 8)
      });
    }
    return out.filter((i) => i.title && i.link);
  }
}

module.exports = FeedParser;
