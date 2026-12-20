'use strict';
const Text = require('../core/Text');

class AnalyticsService {
  constructor(db, vault, settings) {
    this.db = db;
    this.vault = vault;
    this.settings = settings;
    this.bots = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|curl|wget|python|monitor|lighthouse/i;
    this.recent = new Map();
  }

  salt() {
    return this.vault.hmac('dia:' + Text.day());
  }

  record(ctx, input) {
    const agent = ctx.header('user-agent');
    if (!agent || this.bots.test(agent)) return false;
    const type = ['view', 'leitura', 'pesquisa', 'pagina'].includes(input.type) ? input.type : 'pagina';
    const visitor = this.vault.sha256(this.salt() + ctx.ip + agent).slice(0, 24);
    let articleId = '';
    let categorySlug = '';
    if (input.articleId) {
      const a = this.db.articles.byUnique('publicId', String(input.articleId));
      if (a && a.status === 'publicado') {
        articleId = a.id;
        const c = this.db.categories.peek(a.categoryId);
        categorySlug = c ? c.slug : '';
        if (type === 'view') {
          const key = visitor + ':' + a.id;
          if (this.recent.has(key)) return false;
          this.recent.set(key, Date.now());
          if (this.recent.size > 20000) this.recent.clear();
          this.db.articles.update(a.id, { views: a.views + 1 });
        }
      }
    }
    let referrer = '';
    let medium = 'direto';
    try {
      if (input.referrer) {
        const host = new URL(String(input.referrer)).host;
        if (host && host !== ctx.header('host')) {
          referrer = host.slice(0, 120);
          medium = /google|bing|duckduckgo|yahoo|yandex|baidu/.test(host) ? 'pesquisa' : /facebook|instagram|linkedin|twitter|t\.co|x\.com|whatsapp|tiktok|youtube/.test(host) ? 'social' : 'referencia';
        } else if (host) medium = 'interno';
      }
    } catch (e) { /* ignorado */ }
    if (input.utm === 'newsletter') medium = 'newsletter';
    this.db.events.insert({ type, day: Text.day(), path: Text.clean(input.path, 300), articleId, categorySlug, visitor, referrer, medium, duration: Math.min(Math.max(Number(input.duration) || 0, 0), 3600), term: type === 'pesquisa' ? Text.clean(input.term, 120).toLowerCase() : '', device: /mobile|android|iphone/i.test(agent) ? 'movel' : 'desktop', language: ctx.lang, results: Number(input.results) || 0 });
    return true;
  }

  range(days) {
    const from = Text.day(new Date(Date.now() - (days - 1) * 864e5));
    return this.db.events.find({ day: { $gte: from } });
  }

  overview(days) {
    const n = Math.min(Math.max(Number(days) || 7, 1), 90);
    const events = this.range(n);
    const views = events.filter((e) => e.type === 'view');
    const byDay = {};
    for (let i = n - 1; i >= 0; i--) byDay[Text.day(new Date(Date.now() - i * 864e5))] = { day: '', views: 0, visitors: new Set() };
    for (const e of events) if (byDay[e.day] && e.type !== 'leitura') { byDay[e.day].visitors.add(e.visitor); if (e.type === 'view') byDay[e.day].views++; }
    const series = Object.entries(byDay).map(([day, v]) => ({ day, views: v.views, visitors: v.visitors.size }));
    const readings = events.filter((e) => e.type === 'leitura' && e.duration > 0);
    const top = {};
    for (const e of views) if (e.articleId) top[e.articleId] = (top[e.articleId] || 0) + 1;
    const mostRead = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, count]) => { const a = this.db.articles.peek(id); return { title: a ? a.title : '-', url: a ? '/pagina=?' + a.publicId : '', views: count }; });
    const tally = (list, key) => { const m = {}; for (const e of list) if (e[key]) m[e[key]] = (m[e[key]] || 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, count]) => ({ name, count })); };
    const cats = {};
    for (const e of views) if (e.categorySlug) cats[e.categorySlug] = (cats[e.categorySlug] || 0) + 1;
    const searches = tally(events.filter((e) => e.type === 'pesquisa'), 'term');
    return {
      periodDays: n,
      totals: { views: views.length, visitorsApprox: new Set(events.filter((e) => e.type !== 'leitura').map((e) => e.visitor)).size, pageEvents: events.filter((e) => e.type === 'pagina').length, searches: events.filter((e) => e.type === 'pesquisa').length, avgReadSeconds: readings.length ? Math.round(readings.reduce((s, e) => s + e.duration, 0) / readings.length) : 0 },
      series, mostRead, sources: tally(views, 'medium'), referrers: tally(views, 'referrer'), devices: tally(events, 'device'), languages: tally(events, 'language'),
      categories: Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([slug, count]) => ({ slug, count })), searches,
      newsletter: { opens: this.db.outbox.snapshot().reduce((s, o) => s + o.opens, 0), clicks: this.db.outbox.snapshot().reduce((s, o) => s + o.clicks, 0) },
      notes: { verified: 'Visualizacoes e pesquisas sao eventos registados pelo servidor a partir de visitas reais, sem bots conhecidos.', estimated: 'Visitantes unicos sao estimados por um identificador diario anonimo (nao ha cookies). O mesmo leitor em dias diferentes conta como visitantes distintos.' }
    };
  }

  prune() {
    const cut = Text.day(new Date(Date.now() - this.settings.get('analytics.retencaoDias', 400) * 864e5));
    let n = 0;
    for (const e of this.db.events.find({ day: { $lt: cut } })) { this.db.events.remove(e.id); n++; }
    return n;
  }
}

module.exports = AnalyticsService;
