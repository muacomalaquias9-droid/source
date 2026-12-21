'use strict';
const BaseController = require('./BaseController');
const ContentFormatter = require('../core/ContentFormatter');
const Text = require('../core/Text');
const { NotFoundError } = require('../core/Errors');
const pages = require('../seed/pages');

class PublicController extends BaseController {
  register(r) {
    r.get('/', (ctx) => this.home(ctx));
    r.get('/app', (ctx) => ctx.redirect('/'));
    r.get('/pagina=', (ctx) => this.article(ctx));
    r.get('/secao=', (ctx) => this.section(ctx));
    r.get('/noticias', (ctx) => this.scopeList(ctx));
    r.get('/videos', (ctx) => this.videos(ctx));
    r.get('/pesquisa', (ctx) => this.search(ctx));
    r.get('/ia', (ctx) => this.render(ctx, 'ia', {}, { title: 'O OLHO IA', noindex: true }));
    r.get('/entrar', (ctx) => (ctx.user ? ctx.redirect('/admin') : this.render(ctx, 'entrar', {}, { title: 'Área reservada', noindex: true })));
    r.get('/conta', (ctx) => ctx.redirect(ctx.user ? '/admin' : '/entrar'));
    r.get('/newsletter', (ctx) => this.newsletter(ctx));
    r.get('/newsletter/confirmar', (ctx) => this.confirm(ctx));
    r.get('/newsletter/cancelar', (ctx) => this.unsubscribe(ctx));
    r.get('/publicidade', (ctx) => this.render(ctx, 'publicidade', { contact: this.contact() }, { title: 'Publicidade', description: 'Anuncie no O OLHO: formatos, alcance e como falar com a nossa equipa comercial.' }));
    r.get('/mapa-do-site', (ctx) => this.sitemapPage(ctx));
    for (const slug of Object.keys(pages)) r.get('/' + slug, (ctx) => this.text(ctx, slug));
  }

  contact() {
    return this.s.config.get('CONTACT_EMAIL', '') || this.s.config.get('ADMIN_EMAIL', '');
  }

  decorateAll(list, lang) {
    return this.s.pages.cards(list, lang);
  }

  home(ctx) {
    const { articles, translations } = this.s;
    const lang = ctx.lang;
    const all = this.decorateAll(articles.publicList({ limit: 40 }, lang).items, lang);
    const ordered = all.filter((a) => a.featured).concat(all.filter((a) => !a.featured));
    const main = ordered.slice(0, 1);
    const side = ordered.slice(1, 3);
    const latest = all.filter((a) => !main.concat(side).some((x) => x.id === a.id)).slice(0, 6);
    const mostRead = this.decorateAll(articles.publicList({ sort: '-views,-publishedAt', limit: 5 }, lang).items.filter((a) => a.views > 0), lang);
    const cats = this.s.categories.list(lang);
    const photos = ['verde-telemovel', 'roxo-portatil', 'verde-ondas', 'azul-redacao', 'redes-sociais', 'verde-chao', 'visor', 'verde-mesas'];
    const sections = cats.map((c, i) => ({ ...c, img: '/img/portal/' + photos[i % photos.length] + '.jpg', items: this.decorateAll(articles.publicList({ categoryId: c.id, limit: 4 }, lang).items, lang) }));
    const blocks = sections.filter((c) => c.items.length);
    const videos = this.decorateAll(articles.publicList({ video: true, limit: 4 }, lang).items, lang);
    const stats = { sections: cats.length, languages: translations.languages().length, articles: this.s.db.articles.count({ status: 'publicado' }), videos: this.s.db.articles.count((a) => a.status === 'publicado' && !!a.videoUrl) };
    this.render(ctx, 'inicio', { hasNews: all.length > 0, main, side, latest, mostRead, sections, blocks, videos, hasVideos: videos.length > 0, hasMostRead: mostRead.length > 0, stats }, { path: '/', title: this.s.settings.get('site.nome', 'O OLHO') + ' | ' + this.s.settings.get('site.slogan', ''), description: this.s.settings.get('site.descricao', '') });
  }

  listPage(ctx, heading, description, result, base, filters, path) {
    this.render(ctx, 'seccao', { cat: { name: heading, description }, items: this.decorateAll(result.items, ctx.lang), filters, pagination: this.pager(result, ctx, base) }, { title: heading, description, path });
  }

  scopeList(ctx) {
    const scope = ['angola', 'africa', 'internacional'].includes(ctx.query.ambito) ? ctx.query.ambito : '';
    const names = { angola: 'Angola', africa: 'África', internacional: 'Internacional' };
    const result = this.s.articles.publicList({ scope, page: this.page(ctx), limit: 12 }, ctx.lang);
    const filters = [['', 'Todas'], ['angola', 'Angola'], ['africa', 'África'], ['internacional', 'Internacional']].map(([v, label]) => ({ label, url: '/noticias' + (v ? '?ambito=' + v : ''), active: v === scope }));
    this.listPage(ctx, scope ? 'Notícias: ' + names[scope] : 'Todas as notícias', 'As publicações mais recentes do O OLHO.', result, '/noticias' + (scope ? '?ambito=' + scope : ''), filters, '/noticias');
  }

  videos(ctx) {
    const result = this.s.articles.publicList({ video: true, page: this.page(ctx), limit: 12 }, ctx.lang);
    this.listPage(ctx, 'Vídeos', 'Reportagens e entrevistas em vídeo publicadas pela redação.', result, '/videos', [], '/videos');
  }

  sitemapPage(ctx) {
    const cats = this.s.categories.list(ctx.lang).map((c) => '<li><a href="' + c.url + '">' + Text.escape(c.name) + '</a></li>').join('');
    const fixed = Object.entries(pages).map(([slug, p]) => '<li><a href="/' + slug + '">' + Text.escape(p.title) + '</a></li>').join('');
    this.render(ctx, 'texto', { heading: 'Mapa do site', content: '<h2>Secções</h2><ul><li><a href="/">Início</a></li>' + cats + '<li><a href="/videos">Vídeos</a></li><li><a href="/noticias">Todas as notícias</a></li><li><a href="/ia">O OLHO IA</a></li><li><a href="/newsletter">Newsletter</a></li><li><a href="/publicidade">Publicidade</a></li></ul><h2>Informação</h2><ul>' + fixed + '</ul>' }, { title: 'Mapa do site' });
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
    this.render(ctx, 'artigo', { a: p, bodyHtml, related, share, preview: a.status !== 'publicado', statusLabel: a.status, sources: (p.sources || []).map((s) => ({ ...s, host: (() => { try { return new URL(s.url).host; } catch (e) { return s.url; } })() })), canComment: false }, { title: a.seoTitle || p.title, description: a.seoDescription || p.summary || p.subtitle, image: cover, canonical: a.canonical || '/pagina=?' + a.publicId, type: 'article', published: a.publishedAt, modified: a.updatedAt, jsonld: seo.articleLd(a, p), noindex: a.status !== 'publicado' });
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
    this.render(ctx, 'texto', { heading: page.title, lead: page.description, content: page.html.split('{{CONTACT}}').join(Text.escape(this.contact() || 'indisponivel')) }, { title: page.title, description: page.description });
  }
}

module.exports = PublicController;
