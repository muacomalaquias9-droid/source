'use strict';
const Text = require('../core/Text');

class PageBuilder {
  constructor(s) {
    this.s = s;
  }

  decorate(card, lang) {
    const { translations } = this.s;
    return { ...card, kindLabel: translations.t(lang, 'kind.' + card.kind), scopeLabel: translations.t(lang, 'scope.' + card.scope), dateLabel: Text.formatDate(card.publishedAt, lang), verificationLabel: translations.t(lang, 'verification.' + card.verification), isIa: card.origin === 'ia' };
  }

  cards(list, lang) {
    return list.map((c) => ({ ...this.decorate(c, lang), social: c.id ? this.s.social.summary(c.id) : null }));
  }

  ticker(lang) {
    const a = this.s.db.articles.find((x) => x.status === 'publicado' && x.breaking, { sort: '-publishedAt', limit: 1 })[0];
    if (!a) return null;
    const p = this.s.articles.card(a, lang);
    return { title: p.title, url: p.url };
  }

  build(ctx, meta, extra) {
    const { translations, categories, sessions, seo, settings, authz } = this.s;
    const lang = ctx.lang;
    const cats = categories.list(lang).map((c) => ({ ...c, active: ctx.path.startsWith('/secao=') && ctx.rawQuery.split('&')[0] === c.slug }));
    const user = ctx.user ? this.s.auth.serialize(ctx.user, true) : null;
    return {
      lang,
      dir: translations.dir(lang),
      siteName: settings.get('site.nome', 'O OLHO'),
      slogan: settings.get('site.slogan', ''),
      categories: cats,
      languages: translations.languages().map((l) => ({ ...l, current: l.code === lang })),
      user,
      isStaff: !!ctx.user && authz.isStaff(ctx.user),
      csrf: sessions.csrfToken(ctx),
      meta: seo.meta({ path: ctx.path === '/pagina=' || ctx.path === '/secao=' || ctx.path === '/perfil=' ? ctx.path + '?' + ctx.rawQuery.split('&')[0] : ctx.path, ...(meta || {}) }),
      theme: ctx.user ? ctx.user.theme : 'auto',
      year: new Date().getFullYear(),
      path: ctx.path,
      version: (require('../core/StaticServer').current || {}).version || '0',
      layout: ctx.path === '/ia' ? 'chat' : 'portal',
      todayLabel: new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Luanda' }).format(new Date()),
      ticker: this.ticker(lang),
      ...(extra || {})
    };
  }
}

module.exports = PageBuilder;
