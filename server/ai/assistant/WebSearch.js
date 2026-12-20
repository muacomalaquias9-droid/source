'use strict';
const https = require('node:https');
const zlib = require('node:zlib');
const Text = require('../../core/Text');

class WebSearch {
  constructor(config, log) {
    this.config = config;
    this.log = log;
    this.cache = new Map();
    this.ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
    this.allowed = new Set(['www.google.com', 'www.googleapis.com', 'html.duckduckgo.com', 'pt.wikipedia.org', 'en.wikipedia.org', 'es.wikipedia.org', 'fr.wikipedia.org']);
  }

  get(url, headers, depth) {
    return new Promise((resolve, reject) => {
      let u;
      try { u = new URL(url); } catch (e) { reject(new Error('url')); return; }
      if (u.protocol !== 'https:' || !this.allowed.has(u.hostname)) { reject(new Error('host')); return; }
      const req = https.get(u, { headers: { 'User-Agent': this.ua, 'Accept-Encoding': 'gzip', 'Accept-Language': 'pt-PT,pt;q=0.9,en;q=0.5', ...(headers || {}) }, timeout: 6500 }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && (depth || 0) < 3) {
          res.resume();
          this.get(new URL(res.headers.location, u).href, headers, (depth || 0) + 1).then(resolve, reject);
          return;
        }
        const chunks = [];
        let size = 0;
        const stream = res.headers['content-encoding'] === 'gzip' ? res.pipe(zlib.createGunzip()) : res;
        stream.on('data', (c) => { size += c.length; if (size > 1.5e6) { req.destroy(); reject(new Error('grande')); return; } chunks.push(c); });
        stream.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8'), url: u.href }));
        stream.on('error', reject);
      });
      req.on('timeout', () => req.destroy(new Error('tempo')));
      req.on('error', reject);
    });
  }

  clean(html) {
    return Text.decodeEntities(String(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  }

  async google(query, lang) {
    const key = this.config.get('GOOGLE_API_KEY', '');
    const cx = this.config.get('GOOGLE_CX', '');
    if (key && cx) {
      const r = await this.get('https://www.googleapis.com/customsearch/v1?key=' + encodeURIComponent(key) + '&cx=' + encodeURIComponent(cx) + '&num=6&hl=' + lang + '&q=' + encodeURIComponent(query));
      if (r.status !== 200) throw new Error('api ' + r.status);
      const data = JSON.parse(r.body);
      return (data.items || []).map((i) => ({ title: this.clean(i.title), url: i.link, snippet: this.clean(i.snippet || ''), source: 'Google' }));
    }
    const r = await this.get('https://www.google.com/search?hl=' + lang + '&num=8&gbv=1&q=' + encodeURIComponent(query));
    return this.parseGoogle(r.body);
  }

  parseGoogle(html) {
    const out = [];
    const re = /<a href="\/url\?q=(https?:\/\/[^"&]+)[^"]*"[^>]*>([\s\S]*?)<\/a>([\s\S]{0,900}?)(?=<a href="\/url\?q=|$)/g;
    let m;
    while ((m = re.exec(html)) && out.length < 8) {
      let url;
      try { url = decodeURIComponent(m[1]); } catch (e) { continue; }
      if (/google\.|webcache|accounts\./.test(new URL(url).hostname)) continue;
      const title = this.clean(m[2]);
      if (title.length < 4) continue;
      const rest = this.clean(m[3]);
      if (out.some((o) => o.url === url)) continue;
      out.push({ title: title.slice(0, 140), url, snippet: rest.slice(0, 260), source: 'Google' });
    }
    return out;
  }

  async duck(query) {
    const r = await this.get('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query));
    const out = [];
    const re = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(r.body)) && out.length < 6) {
      let url = Text.decodeEntities(m[1]);
      const wrapped = url.match(/uddg=([^&]+)/);
      if (wrapped) url = decodeURIComponent(wrapped[1]);
      if (!/^https?:\/\//.test(url)) continue;
      out.push({ title: this.clean(m[2]).slice(0, 140), url, snippet: this.clean(m[3]).slice(0, 260), source: 'Web' });
    }
    return out;
  }

  async wiki(query, lang) {
    const code = ['pt', 'en', 'es', 'fr'].includes(lang) ? lang : 'pt';
    const url = 'https://' + code + '.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=3&prop=extracts|info&exintro=1&explaintext=1&exsentences=5&inprop=url&redirects=1&gsrsearch=' + encodeURIComponent(query);
    const r = await this.get(url);
    const pages = Object.values((JSON.parse(r.body).query || {}).pages || {}).sort((a, b) => a.index - b.index);
    const top = pages.find((p) => p.extract && p.extract.length > 60);
    return top ? { title: top.title, url: top.fullurl, extract: top.extract.replace(/\s+/g, ' ').trim(), lang: code } : null;
  }

  async search(query, lang) {
    const key = lang + ':' + query.toLowerCase();
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < 600000) return hit.value;
    const guard = (p) => p.catch((e) => { if (this.log) this.log.warn('ia.web', e.message); return null; });
    const [wiki, google] = await Promise.all([guard(this.wiki(query, lang)), guard(this.google(query, lang))]);
    let results = google || [];
    let engine = results.length ? 'Google' : '';
    if (!results.length) { results = (await guard(this.duck(query))) || []; if (results.length) engine = 'Web'; }
    const value = { query, results, wiki, engine };
    if (results.length || wiki) {
      this.cache.set(key, { at: Date.now(), value });
      if (this.cache.size > 300) this.cache.delete(this.cache.keys().next().value);
    }
    return value;
  }
}

module.exports = WebSearch;
