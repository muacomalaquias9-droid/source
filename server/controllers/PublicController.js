'use strict';
const BaseController = require('./BaseController');
const ContentFormatter = require('../core/ContentFormatter');
const Text = require('../core/Text');
const { NotFoundError } = require('../core/Errors');
const pages = require('../seed/pages');

class PublicController extends BaseController {
  register(r) {
    r.get('/', (ctx) => this.landing(ctx));
    r.get('/app', (ctx) => this.home(ctx));
    r.get('/pagina=', (ctx) => this.article(ctx));
    r.get('/secao=', (ctx) => this.section(ctx));
    r.get('/perfil=', (ctx) => this.profile(ctx));
    r.get('/pesquisa', (ctx) => this.search(ctx));
    r.get('/ia', (ctx) => this.render(ctx, 'ia', {}, { title: 'O OLHO IA', noindex: true }));
    r.get('/entrar', (ctx) => (ctx.user ? ctx.redirect('/conta') : this.render(ctx, 'entrar', {}, { title: this.s.translations.t(ctx.lang, 'nav.login'), noindex: true })));
    r.get('/registar', (ctx) => (ctx.user ? ctx.redirect('/conta') : this.render(ctx, 'registar', {}, { title: this.s.translations.t(ctx.lang, 'nav.register'), noindex: true })));
    r.get('/conta', (ctx) => this.account(ctx));
    r.get('/newsletter', (ctx) => this.newsletter(ctx));
    r.get('/newsletter/confirmar', (ctx) => this.confirm(ctx));
    r.get('/newsletter/cancelar', (ctx) => this.unsubscribe(ctx));
    for (const slug of Object.keys(pages)) r.get('/' + slug, (ctx) => this.text(ctx, slug));
  }

  decorateAll(list, lang) {
    return this.s.pages.cards(list, lang);
  }

  home(ctx) {
    const { articles, translations } = this.s;
    const lang = ctx.lang;
    const tab = ['mais-lidas', 'angola'].includes(ctx.query.aba) ? ctx.query.aba : 'para-si';
    const opts = tab === 'mais-lidas' ? { sort: '-views,-publishedAt', limit: 10 } : tab === 'angola' ? { scope: 'angola', limit: 10 } : { limit: 10 };
    const feed = articles.publicList({ ...opts, page: this.page(ctx) }, lang);
    const all = articles.publicList({ limit: 40 }, lang).items;
    const hero = all.find((a) => a.featured) || all[0] || null;
    const picks = all.filter((a) => hero && a.id !== hero.id).slice(0, 2);
    const mostRead = articles.publicList({ sort: '-views,-publishedAt', limit: 5 }, lang).items.filter((a) => a.views > 0);
    const sections = this.s.categories.list(lang).map((c) => ({ ...c, items: this.decorateAll(articles.publicList({ categoryId: c.id, limit: 3 }, lang).items, lang) })).filter((c) => c.items.length);
    const tabs = [['para-si', 'home.tab.foryou'], ['mais-lidas', 'home.tab.trending'], ['angola', 'home.tab.angola']].map(([key, label]) => ({ key, label: translations.t(lang, label), active: key === tab }));
    this.render(ctx, 'inicio', { hero: hero && this.s.pages.decorate(hero, lang), picks: this.decorateAll(picks, lang), feed: this.decorateAll(feed.items, lang), pagination: this.pager(feed, ctx, '/app?aba=' + tab), mostRead: this.decorateAll(mostRead, lang), sections, tabs, empty: !all.length }, { path: '/app', title: translations.t(lang, 'nav.home') });
  }

  landing(ctx) {
    const { articles, translations } = this.s;
    const lang = ctx.lang;
    const all = this.decorateAll(articles.publicList({ limit: 14 }, lang).items, lang);
    const ordered = all.filter((a) => a.featured).concat(all.filter((a) => !a.featured));
    const mosaic = ordered.slice(0, 5);
    const picks = ordered.slice(5, 9);
    const spotlight = ordered.slice(0, 4);
    const photos = ['verde-telemovel', 'roxo-portatil', 'verde-ondas', 'azul-redacao', 'redes-sociais', 'verde-chao', 'visor'];
    const cats = this.s.categories.list(lang);
    const sections = cats.map((c, i) => ({ name: c.name, url: c.url, description: c.description, img: '/img/portal/' + photos[i % photos.length] + '.jpg' }));
    const stats = { sections: cats.length, languages: translations.languages().length, articles: this.s.db.articles.count({ status: 'publicado' }), knowledge: this.s.db.knowledge.count({ active: true }) };
    const m = (i) => (mosaic[i] ? [mosaic[i]] : []);
    this.render(ctx, 'landing', { empty: !all.length, big: m(0), r1: m(1), r2: m(2), s1: m(3), s2: m(4), hasMosaic: mosaic.length > 0, mosaicCount: mosaic.length, pickMain: picks.slice(0, 1), pickList: picks.slice(1), spotlight, sections, hasPicks: picks.length > 0, hasSpotlight: spotlight.length > 0, stats }, { path: '/', title: this.s.settings.get('site.nome', 'O OLHO') + ' | ' + this.s.settings.get('site.slogan', ''), layout: 'landing' });
  }

  pager(result, ctx, base) {
    const join = base.includes('?') ? '&' : '?';
    return { page: result.page, pages: result.pages, hasPrev: result.page > 1, hasNext: result.page < result.pages, prev: base + join + 'p=' + (result.page - 1), next: base + join + 'p=' + (result.page + 1), show: result.pages > 1 };
  }

  article(ctx) {
    const { articles, translations, seo } = this.s;
    const id = this.key(ctx).replace(/\D/g, '');
    const a = id ? articles.byPublicId(id, ctx.user) : null;
    if (!a) throw new NotFoundError();
    const lang = ctx.lang;
    const p = this.s.pages.decorate(articles.present(a, lang), lang);
    const bodyHtml = ContentFormatter.toHtml(p.body, articles.mediaResolver());
    delete p.body;
    const related = this.decorateAll(articles.related(a, lang, 3), lang);
    const share = seo.shareLinks(p).map((l) => ({ ...l }));
    const cover = a.coverMediaId ? p.cover : '/img/og-padrao.png';
    this.render(ctx, 'artigo', { a: p, bodyHtml, related, share, preview: a.status !== 'publicado', statusLabel: a.status, sources: (p.sources || []).map((s) => ({ ...s, host: (() => { try { return new URL(s.url).host; } catch (e) { return s.url; } })() })), canComment: !!ctx.user }, { title: a.seoTitle || p.title, description: a.seoDescription || p.summary || p.subtitle, image: cover, canonical: a.canonical || '/pagina=?' + a.publicId, type: 'article', published: a.publishedAt, modified: a.updatedAt, jsonld: seo.articleLd(a, p), noindex: a.status !== 'publicado' });
  }

  section(ctx) {
    const { categories, articles } = this.s;
    const cat = categories.bySlug(this.key(ctx), ctx.lang);
    if (!cat || !cat.active) throw new NotFoundError();
    const kind = ctx.query.tipo || '';
    const scope = ctx.query.ambito || '';
    const result = articles.publicList({ categoryId: cat.id, kind, scope, page: this.page(ctx), limit: 12 }, ctx.lang);
    const base = '/secao=?' + cat.slug;
    const qs = (extra) => base + (extra ? '&' + extra : '');
    const filters = [['', 'common.all'], ['angola', 'scope.angola'], ['africa', 'scope.africa'], ['internacional', 'scope.internacional']].map(([v, k]) => ({ label: this.s.translations.t(ctx.lang, k), url: qs(v ? 'ambito=' + v : ''), active: v === scope }));
    this.render(ctx, 'seccao', { cat, items: this.decorateAll(result.items, ctx.lang), filters, pagination: this.pager(result, ctx, qs(scope ? 'ambito=' + scope : '')) }, { title: cat.name, description: cat.description, path: '/secao=?' + cat.slug });
  }

  profile(ctx) {
    const p = this.s.users.publicProfile(this.key(ctx).replace(/\D/g, ''), ctx.user);
    if (!p) throw new NotFoundError();
    const articles = this.decorateAll(p.articles.map((a) => this.s.articles.card(a, ctx.lang)), ctx.lang);
    this.render(ctx, 'perfil', { p: { ...p, initial: p.name.slice(0, 1).toUpperCase(), sinceLabel: Text.formatDate(p.since, ctx.lang), url: '/perfil=?' + p.publicId, roleLabel: p.role === 'leitor' ? '' : p.role }, articles }, { title: p.name, description: p.headline || p.bio, type: 'profile', noindex: !p.articles.length });
  }

  search(ctx) {
    const q = Text.clean(ctx.query.q, 120);
    let items = [];
    if (q.length >= 2) {
      const hits = this.s.ia.retrieve(q, { types: ['a'], limit: 20 }).filter((h) => h.coverage >= 0.5 || h.hybrid > 0.45);
      items = hits.map((h) => this.s.db.articles.get(h.refId)).filter(Boolean).map((a) => this.s.articles.card(a, ctx.lang));
      this.s.analytics.record(ctx, { type: 'pesquisa', term: q, path: '/pesquisa', results: items.length });
    }
    this.render(ctx, 'pesquisa', { q, items: this.decorateAll(items, ctx.lang), searched: q.length >= 2, count: items.length }, { title: q ? this.s.translations.t(ctx.lang, 'search.results') + ': ' + q : this.s.translations.t(ctx.lang, 'nav.search'), noindex: true });
  }

  account(ctx) {
    if (!ctx.user) return ctx.redirect('/entrar');
    return this.render(ctx, 'conta', { themes: ['auto', 'escuro', 'claro'].map((t) => ({ key: t, label: this.s.translations.t(ctx.lang, t === 'auto' ? 'theme.auto' : t === 'escuro' ? 'theme.dark' : 'theme.light') })) }, { title: this.s.translations.t(ctx.lang, 'account.title'), noindex: true });
  }

  newsletter(ctx) {
    const topics = this.s.categories.list(ctx.lang).map((c) => ({ slug: c.slug, name: c.name }));
    this.render(ctx, 'newsletter', { topics }, { title: this.s.translations.t(ctx.lang, 'newsletter.title'), description: this.s.translations.t(ctx.lang, 'newsletter.lead') });
  }

  confirm(ctx) {
    const sub = this.s.newsletters.confirm(ctx.query.t);
    this.render(ctx, 'newsletter-resultado', { ok: !!sub, title: sub ? 'Subscri\u00e7\u00e3o confirmada' : 'Liga\u00e7\u00e3o inv\u00e1lida ou expirada', message: sub ? 'Obrigado! A partir de agora receber\u00e1 a Newsletter Quinzenal do O OLHO.' : 'Pe\u00e7a uma nova subscri\u00e7\u00e3o na p\u00e1gina da newsletter.' }, { title: 'Newsletter', noindex: true });
  }

  unsubscribe(ctx) {
    const sub = this.s.newsletters.unsubscribe(ctx.query.t);
    this.render(ctx, 'newsletter-resultado', { ok: !!sub, title: sub ? 'Subscri\u00e7\u00e3o cancelada' : 'Liga\u00e7\u00e3o inv\u00e1lida', message: sub ? 'N\u00e3o receber\u00e1 mais a newsletter. Pode voltar a subscrever quando quiser.' : 'N\u00e3o foi poss\u00edvel identificar a subscri\u00e7\u00e3o.' }, { title: 'Newsletter', noindex: true });
  }

  text(ctx, slug) {
    const page = pages[slug];
    this.render(ctx, 'texto', { heading: page.title, content: page.html }, { title: page.title, description: page.description });
  }
}

module.exports = PublicController;
