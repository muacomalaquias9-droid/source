'use strict';
const Text = require('../core/Text');

class SeoService {
  constructor(config, settings, db, articles, categories) {
    this.config = config;
    this.settings = settings;
    this.db = db;
    this.articles = articles;
    this.categories = categories;
  }

  abs(path) {
    return /^https?:/.test(path) ? path : this.config.siteUrl + path;
  }

  meta(opts) {
    const site = this.settings.get('site.nome', 'O OLHO');
    const title = opts.title ? opts.title + ' | ' + site : site + ' \u2014 ' + this.settings.get('site.slogan', '');
    const description = Text.truncate(opts.description || this.settings.get('site.descricao', ''), 165);
    const image = this.abs(opts.image || '/img/og-padrao.png');
    const canonical = this.abs(opts.canonical || opts.path || '/');
    return { title, description, canonical, image, type: opts.type || 'website', robots: opts.noindex ? 'noindex,nofollow' : 'index,follow,max-image-preview:large', twitter: this.settings.get('seo.twitter', ''), published: opts.published || '', modified: opts.modified || '', jsonld: opts.jsonld ? JSON.stringify(opts.jsonld).replace(/</g, '\\u003c') : '' };
  }

  articleLd(a, p) {
    const site = this.settings.get('site.nome', 'O OLHO');
    const crumbs = [{ name: site, url: '/' }];
    if (p.category) crumbs.push({ name: p.category.name, url: p.category.url });
    crumbs.push({ name: p.title, url: p.url });
    return [
      { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: Text.truncate(p.title, 110), description: p.summary, image: [this.abs(p.cover.endsWith('.svg') ? '/img/og-padrao.png' : p.cover)], datePublished: a.publishedAt, dateModified: a.updatedAt, inLanguage: a.language, mainEntityOfPage: this.abs(p.url), author: p.author ? { '@type': 'Person', name: p.author.name, url: this.abs(p.author.url) } : undefined, publisher: { '@type': 'Organization', name: site, logo: { '@type': 'ImageObject', url: this.abs('/logo.svg') } }, articleSection: p.category ? p.category.name : undefined, keywords: (a.tags || []).join(', ') },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: this.abs(c.url) })) }
    ];
  }

  sitemap() {
    const urls = [{ loc: '/', freq: 'hourly' }, { loc: '/newsletter', freq: 'monthly' }, { loc: '/sobre', freq: 'yearly' }, { loc: '/videos', freq: 'daily' }, { loc: '/noticias', freq: 'daily' }, { loc: '/publicidade', freq: 'yearly' }, { loc: '/politica-editorial', freq: 'yearly' }, { loc: '/privacidade', freq: 'yearly' }, { loc: '/termos-de-uso', freq: 'yearly' }, { loc: '/cookies', freq: 'yearly' }, { loc: '/contacto', freq: 'yearly' }];
    for (const c of this.db.categories.find({ active: true })) urls.push({ loc: '/secao=?' + c.slug, freq: 'daily' });
    for (const a of this.db.articles.find({ status: 'publicado' }, { sort: '-publishedAt', limit: 5000 })) urls.push({ loc: '/pagina=?' + a.publicId, lastmod: (a.updatedAt || a.publishedAt).slice(0, 10), freq: 'weekly' });
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.map((u) => '<url><loc>' + Text.escape(this.abs(u.loc)) + '</loc>' + (u.lastmod ? '<lastmod>' + u.lastmod + '</lastmod>' : '') + '<changefreq>' + u.freq + '</changefreq></url>').join('\n') + '\n</urlset>';
  }

  robots() {
    return ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', 'Disallow: /entrar', 'Disallow: /ia', 'Disallow: /t/', 'Sitemap: ' + this.abs('/sitemap.xml'), ''].join('\n');
  }

  rss() {
    const site = this.settings.get('site.nome', 'O OLHO');
    const items = this.db.articles.find({ status: 'publicado' }, { sort: '-publishedAt', limit: 30 }).map((a) => '<item><title>' + Text.escape(a.title) + '</title><link>' + Text.escape(this.abs('/pagina=?' + a.publicId)) + '</link><guid isPermaLink="true">' + Text.escape(this.abs('/pagina=?' + a.publicId)) + '</guid><pubDate>' + new Date(a.publishedAt).toUTCString() + '</pubDate><description>' + Text.escape(a.summary || a.subtitle) + '</description></item>').join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>' + Text.escape(site) + '</title><link>' + this.abs('/') + '</link><description>' + Text.escape(this.settings.get('site.descricao', '')) + '</description><language>pt</language>\n' + items + '\n</channel></rss>';
  }

  shareLinks(p) {
    const url = encodeURIComponent(this.abs(p.url));
    const title = encodeURIComponent(p.title);
    return [
      { name: 'Facebook', icon: 'facebook', url: 'https://www.facebook.com/sharer/sharer.php?u=' + url },
      { name: 'WhatsApp', icon: 'whatsapp', url: 'https://wa.me/?text=' + title + '%20' + url },
      { name: 'LinkedIn', icon: 'linkedin', url: 'https://www.linkedin.com/sharing/share-offsite/?url=' + url },
      { name: 'X', icon: 'x', url: 'https://twitter.com/intent/tweet?text=' + title + '&url=' + url }
    ];
  }
}

module.exports = SeoService;
