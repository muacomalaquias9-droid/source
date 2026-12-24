'use strict';
const { NotFoundError, ForbiddenError, ValidationError } = require('../core/Errors');
const Text = require('../core/Text');
const ContentFormatter = require('../core/ContentFormatter');
const Article = require('../models/Article');
const VideoLink = require('../core/VideoLink');

class ArticleService {
  constructor(deps) {
    Object.assign(this, deps);
  }

  clean(input, user) {
    const errors = {};
    const out = {};
    const set = (k, v) => { out[k] = v; };
    if (input.title !== undefined) { const t = Text.clean(input.title, 180); if (t.length < 5) errors.title = 'minimo 5 caracteres'; set('title', t); }
    if (input.subtitle !== undefined) set('subtitle', Text.clean(input.subtitle, 260));
    if (input.summary !== undefined) set('summary', Text.clean(input.summary, 600));
    if (input.bodyText !== undefined) { set('body', ContentFormatter.parse(input.bodyText)); set('readingMinutes', Text.readingMinutes(ContentFormatter.toPlain(out.body))); }
    if (Array.isArray(input.blocks)) { set('body', ContentFormatter.sanitize(input.blocks)); set('readingMinutes', Text.readingMinutes(ContentFormatter.toPlain(out.body))); }
    if (input.journal !== undefined && ['classico', 'moderno', 'revista', 'tabloide'].includes(input.journal)) set('journal', input.journal);
    if (input.frame !== undefined && ['nenhuma', 'simples', 'dupla', 'destaque'].includes(input.frame)) set('frame', input.frame);
    if (input.categoryId !== undefined) { if (!this.db.categories.peek(input.categoryId)) errors.categoryId = 'seccao invalida'; set('categoryId', input.categoryId); }
    if (input.tags !== undefined) set('tags', (Array.isArray(input.tags) ? input.tags : String(input.tags).split(',')).map((t) => Text.clean(t, 40)).filter(Boolean).slice(0, 12));
    if (input.kind !== undefined && Article.kinds.includes(input.kind)) set('kind', input.kind);
    if (input.scope !== undefined && Article.scopes.includes(input.scope)) set('scope', input.scope);
    if (input.language !== undefined && /^[a-z]{2}$/.test(input.language)) set('language', input.language);
    if (input.coverTheme !== undefined) set('coverTheme', Text.clean(input.coverTheme, 30));
    if (input.coverMediaId !== undefined) set('coverMediaId', /^[a-f0-9]{16}$/.test(input.coverMediaId) && this.db.media.peek(input.coverMediaId) ? input.coverMediaId : '');
    if (input.videoUrl !== undefined) { const v = String(input.videoUrl || '').trim(); const parsed = v ? VideoLink.parse(v) : null; if (v && !parsed) errors.videoUrl = 'use uma ligacao https do YouTube, Vimeo ou um ficheiro mp4/webm'; else set('videoUrl', parsed ? parsed.url : ''); }
    if (input.coverAlt !== undefined) set('coverAlt', Text.clean(input.coverAlt, 200));
    if (input.seoTitle !== undefined) set('seoTitle', Text.clean(input.seoTitle, 70));
    if (input.seoDescription !== undefined) set('seoDescription', Text.clean(input.seoDescription, 170));
    if (input.canonical !== undefined) set('canonical', input.canonical ? Text.safeUrl(input.canonical) : '');
    if (input.sources !== undefined) set('sources', (Array.isArray(input.sources) ? input.sources : []).slice(0, 30).map((s) => ({ name: Text.clean(s.name, 100), url: Text.safeUrl(s.url) })).filter((s) => s.name && s.url));
    if (input.verification !== undefined && ['confirmado', 'alegacao', 'nao_verificado', 'analise', 'opiniao'].includes(input.verification)) set('verification', input.verification);
    if (user && this.authz.can(user, 'artigos.publicar')) {
      if (input.featured !== undefined) set('featured', !!input.featured);
      if (input.breaking !== undefined) set('breaking', !!input.breaking);
    }
    if (input.allowComments !== undefined) set('allowComments', !!input.allowComments);
    if (input.translations && typeof input.translations === 'object') {
      const tr = {};
      for (const [lang, v] of Object.entries(input.translations).slice(0, 12)) {
        if (!/^[a-z]{2}$/.test(lang) || !v || typeof v !== 'object') continue;
        tr[lang] = { title: Text.clean(v.title, 180), subtitle: Text.clean(v.subtitle, 260), summary: Text.clean(v.summary, 600), body: ContentFormatter.parse(v.bodyText || '') };
      }
      set('translations', tr);
    }
    if (out.body || out.coverMediaId) {
      const ids = new Set((out.body || input.existingBody || []).filter((b) => b.t === 'img').map((b) => b.id));
      if (out.coverMediaId) ids.add(out.coverMediaId);
      for (const id of ids) if (!this.db.media.peek(id)) errors.blocks = 'uma das imagens ja nao existe';
      if (ids.size > 5) errors.blocks = 'maximo de 5 imagens por noticia';
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return out;
  }

  snapshot(a) {
    const { id, createdAt, updatedAt, views, ...rest } = a;
    return { ...rest, bodyText: ContentFormatter.toText(a.body) };
  }

  revise(article, userId, action, note) {
    this.db.revisions.insert({ articleId: article.id, version: article.version, snapshot: this.snapshot(article), authorId: userId || '', action, note: note || '' });
  }

  create(ctx, input) {
    const data = this.clean(input, ctx.user);
    if (!data.title) throw new ValidationError({ title: 'obrigatorio' });
    if (!data.categoryId) throw new ValidationError({ categoryId: 'obrigatorio' });
    const cat = this.db.categories.peek(data.categoryId);
    const article = this.db.articles.insert({ ...data, slug: Text.slugify(data.title, 90), publicId: this.ids.next('articles', 'publicId', 6), authorId: ctx.user.id, coverTheme: data.coverTheme || cat.theme });
    this.revise(article, ctx.user.id, 'criacao');
    this.audit.record(ctx, 'artigo.criar', article.id);
    return article;
  }

  canEdit(user, article) {
    if (this.authz.can(user, 'artigos.publicar')) return true;
    return article.authorId === user.id && ['rascunho', 'rejeitado'].includes(article.status);
  }

  update(ctx, id, input) {
    const article = this.db.articles.get(id);
    if (!article) throw new NotFoundError();
    if (!this.canEdit(ctx.user, article)) throw new ForbiddenError('Sem permissao para editar este artigo neste estado');
    const data = this.clean(input, ctx.user);
    if (data.title && data.title !== article.title && article.status !== 'publicado') data.slug = Text.slugify(data.title, 90);
    const next = this.db.articles.update(id, { ...data, version: article.version + 1 });
    this.revise(next, ctx.user.id, 'edicao', Text.clean(input.note, 200));
    if (next.status === 'publicado') { this.ia.indexArticle(next); this.hub.publish('artigo_atualizado', { id: next.publicId }, { type: 'publico' }); }
    this.audit.record(ctx, 'artigo.editar', id);
    return next;
  }

  transition(ctx, id, action, payload) {
    const a = this.db.articles.get(id);
    if (!a) throw new NotFoundError();
    const user = ctx.user;
    const can = (p) => this.authz.can(user, p);
    const own = a.authorId === user.id;
    const t = payload || {};
    let patch = null;
    const fail = () => { throw new ForbiddenError('Transicao nao permitida: ' + a.status + ' -> ' + action); };
    switch (action) {
      case 'submeter': if (!(own || can('artigos.publicar')) || !['rascunho', 'rejeitado'].includes(a.status)) fail(); patch = { status: 'revisao', reviewNote: '' }; break;
      case 'aprovar': if (!can('artigos.publicar') || a.status !== 'revisao') fail(); patch = { status: 'aprovado', reviewerId: user.id, reviewNote: Text.clean(t.note, 500) }; break;
      case 'rejeitar': if (!can('artigos.publicar') || !['revisao', 'aprovado'].includes(a.status)) fail(); if (!Text.clean(t.note, 500)) throw new ValidationError({ note: 'indique o motivo' }); patch = { status: 'rejeitado', reviewerId: user.id, reviewNote: Text.clean(t.note, 500) }; break;
      case 'voltar': if (!can('artigos.publicar') || !['revisao', 'aprovado', 'agendado'].includes(a.status)) fail(); patch = { status: 'rascunho', scheduledAt: '' }; break;
      case 'agendar': {
        if (!can('artigos.publicar') || a.status !== 'aprovado') fail();
        const when = new Date(t.scheduledAt);
        if (Number.isNaN(when.getTime()) || when < new Date()) throw new ValidationError({ scheduledAt: 'indique uma data futura' });
        patch = { status: 'agendado', scheduledAt: when.toISOString() };
        break;
      }
      case 'publicar': if (!can('artigos.publicar') || !(['aprovado', 'agendado'].includes(a.status) || (ctx.user && ['admin', 'moderador'].includes(ctx.user.role) && ['rascunho', 'revisao'].includes(a.status)))) fail(); patch = { status: 'publicado', publishedAt: new Date().toISOString(), scheduledAt: '' }; break;
      case 'arquivar': if (!can('artigos.publicar') || !['publicado', 'rejeitado', 'rascunho'].includes(a.status)) fail(); patch = { status: 'arquivado' }; break;
      case 'restaurar': if (!can('artigos.publicar') || a.status !== 'arquivado') fail(); patch = { status: 'rascunho' }; break;
      default: throw new ValidationError({ action: 'acao desconhecida' });
    }
    if (patch.status === 'publicado' && a.origin === 'ia' && !a.reviewerId && !patch.reviewerId) throw new ForbiddenError('Conteudo preparado pela IA exige aprovacao humana antes de publicar');
    return this.apply(ctx, a, patch, action, Text.clean(t.note, 200));
  }

  apply(ctx, article, patch, action, note) {
    const next = this.db.articles.update(article.id, { ...patch, version: article.version + 1 });
    this.revise(next, ctx && ctx.user ? ctx.user.id : '', action, note);
    this.audit.record(ctx || {}, 'artigo.' + action, article.id, { de: article.status, para: next.status });
    if (next.status === 'publicado') {
      this.ia.indexArticle(next);
      this.ia.learnFromArticle(next);
      const cat = this.db.categories.peek(next.categoryId);
      this.bus.emit('artigo:publicado', { ...next, categoryName: cat ? cat.name : '' });
      if (next.topicId) this.db.topics.update(next.topicId, { status: 'publicado' });
    } else {
      this.ia.unindex('a:' + next.id);
    }
    if (next.status === 'revisao') this.bus.emit('artigo:revisao', next);
    if (['aprovado', 'rejeitado'].includes(next.status) && next.authorId !== (ctx && ctx.user && ctx.user.id)) this.notifications.notifyUser(next.authorId, 'artigo', 'O seu artigo foi ' + next.status, next.title, '/cordenacao/artigos');
    return next;
  }

  publishDue() {
    const now = new Date().toISOString();
    const due = this.db.articles.find({ status: 'agendado', scheduledAt: { $lte: now } });
    for (const a of due) this.apply(null, a, { status: 'publicado', publishedAt: now, scheduledAt: '' }, 'publicar_agendado', 'publicacao agendada');
    return due.length;
  }

  remove(ctx, id) {
    const a = this.db.articles.get(id);
    if (!a) throw new NotFoundError();
    if (!['admin', 'moderador'].includes(ctx.user.role)) throw new ForbiddenError('Apenas administradores e moderadores podem eliminar publicacoes');
    for (const c of this.db.comments.find({ articleId: id })) this.db.comments.remove(c.id);
    for (const r of this.db.reactions.find({ articleId: id })) this.db.reactions.remove(r.id);
    this.db.articles.remove(id);
    for (const r of this.db.revisions.find({ articleId: id })) this.db.revisions.remove(r.id);
    this.ia.unindex('a:' + id);
    this.audit.record(ctx, 'artigo.remover', id, {}, 'aviso');
  }

  fromDraft(ctx, draftId) {
    const draft = this.db.drafts.get(draftId);
    if (!draft) throw new NotFoundError();
    if (draft.status === 'convertido') throw new ForbiddenError('Rascunho ja convertido');
    const c = draft.content;
    const cat = this.db.categories.byUnique('slug', c.categorySlug) || this.db.categories.find({}, { sort: 'order', limit: 1 })[0];
    const body = c.structure.map((s) => '## ' + s + '\n\n[A redigir pelo jornalista com base nas fontes e verificacoes]').join('\n\n');
    const article = this.db.articles.insert({
      title: c.headline.length < 5 ? c.headline + ' ....' : c.headline, subtitle: c.subtitle, summary: c.summary, body: ContentFormatter.parse(body), categoryId: cat.id, tags: c.tags, authorId: ctx.user.id,
      slug: Text.slugify(c.headline, 90), publicId: this.ids.next('articles', 'publicId', 6), scope: c.scope || 'internacional', coverTheme: cat.theme, sources: c.sources.map((s) => ({ name: s.name, url: s.url })), origin: 'ia', draftId, topicId: draft.topicId, verification: 'nao_verificado'
    });
    this.revise(article, ctx.user.id, 'criado_de_rascunho_ia');
    this.db.drafts.update(draftId, { status: 'convertido', articleId: article.id, reviewerId: ctx.user.id });
    this.audit.record(ctx, 'ia.rascunho.converter', draftId, { artigo: article.id });
    return article;
  }

  adminList(query) {
    const q = Text.clean(query.q, 80).toLowerCase();
    const where = (a) => (!query.status || a.status === query.status) && (!query.categoryId || a.categoryId === query.categoryId) && (!query.origin || a.origin === query.origin) && (!q || a.title.toLowerCase().includes(q));
    const page = this.db.articles.page(where, { sort: query.sort || '-updatedAt', page: Number(query.page) || 1, limit: 20 });
    const authors = {};
    return { ...page, items: page.items.map((a) => this.adminRow(a, authors)) };
  }

  adminRow(a, cache) {
    const c = cache || {};
    if (!(a.authorId in c)) { const u = this.db.users.peek(a.authorId); c[a.authorId] = u ? u.name : '-'; }
    const cat = this.db.categories.peek(a.categoryId);
    return { id: a.id, publicId: a.publicId, title: a.title, status: a.status, kind: a.kind, origin: a.origin, author: c[a.authorId], authorId: a.authorId, category: cat ? cat.name : '-', categoryId: a.categoryId, updatedAt: a.updatedAt, publishedAt: a.publishedAt, scheduledAt: a.scheduledAt, views: a.views, version: a.version, reviewNote: a.reviewNote, url: '/pagina=?' + a.publicId };
  }

  counts() {
    const out = {};
    for (const s of Article.statuses) out[s] = this.db.articles.count({ status: s });
    return out;
  }

  detail(id) {
    const a = this.db.articles.get(id);
    if (!a) throw new NotFoundError();
    const media = {};
    for (const id of new Set([a.coverMediaId, ...(a.body || []).filter((b) => b.t === 'img').map((b) => b.id)].filter(Boolean))) { const m = this.db.media.peek(id); if (m) media[id] = '/media/' + m.storedName; }
    return { ...a, media, bodyText: ContentFormatter.toText(a.body), translations: Object.fromEntries(Object.entries(a.translations || {}).map(([l, v]) => [l, { ...v, bodyText: ContentFormatter.toText(v.body) }])) };
  }

  history(id) {
    return this.db.revisions.find({ articleId: id }, { sort: '-version' }).map((r) => ({ id: r.id, version: r.version, action: r.action, note: r.note, createdAt: r.createdAt, author: (this.db.users.peek(r.authorId) || {}).name || 'sistema' }));
  }

  diff(id, from, to) {
    const get = (v) => this.db.revisions.find({ articleId: id, version: Number(v) })[0];
    const a = get(from);
    const b = get(to);
    if (!a || !b) throw new NotFoundError('Versao nao encontrada');
    const fields = ['title', 'subtitle', 'summary', 'status', 'categoryId', 'kind', 'scope'].filter((f) => a.snapshot[f] !== b.snapshot[f]).map((f) => ({ field: f, from: a.snapshot[f], to: b.snapshot[f] }));
    return { from: Number(from), to: Number(to), fields, lines: this.lineDiff(String(a.snapshot.bodyText || '').split('\n'), String(b.snapshot.bodyText || '').split('\n')) };
  }

  lineDiff(a, b) {
    const n = a.length;
    const m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { out.push({ op: '=', text: a[i] }); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ op: '-', text: a[i++] }); else out.push({ op: '+', text: b[j++] });
    }
    while (i < n) out.push({ op: '-', text: a[i++] });
    while (j < m) out.push({ op: '+', text: b[j++] });
    return out.slice(0, 600);
  }

  coverUrl(a) {
    if (a.coverMediaId) { const m = this.db.media.peek(a.coverMediaId); if (m) return '/media/' + m.storedName; }
    const fallback = ['verde-telemovel', 'roxo-portatil', 'verde-ondas', 'azul-redacao', 'redes-sociais', 'verde-chao', 'visor', 'verde-mesas', 'azul-claro-posts', 'direcoes'];
    return '/img/portal/' + fallback[parseInt(this.vault.sha256(a.publicId).slice(0, 6), 16) % fallback.length] + '.jpg';
  }

  mediaResolver() {
    return (id) => { const m = this.db.media.peek(id); return m ? { url: '/media/' + m.storedName, alt: m.alt, caption: m.caption, attribution: m.attribution, width: m.width, height: m.height } : null; };
  }

  present(a, lang) {
    const tr = (a.translations || {})[lang];
    const t = tr && tr.title ? { ...a, title: tr.title, subtitle: tr.subtitle || a.subtitle, summary: tr.summary || a.summary, body: tr.body && tr.body.length ? tr.body : a.body } : a;
    const cat = this.db.categories.peek(a.categoryId);
    const author = this.db.users.peek(a.authorId);
    const catView = cat ? this.categories.localize(cat, lang) : null;
    return { id: a.id, publicId: a.publicId, url: '/pagina=?' + a.publicId, title: t.title, subtitle: t.subtitle, summary: t.summary, kind: a.kind, scope: a.scope, origin: a.origin, verification: a.verification, tags: a.tags, category: catView, author: author ? { name: author.name, url: '/perfil=?' + author.publicId, publicId: author.publicId, avatarColor: author.avatarColor, headline: author.headline } : null, publishedAt: a.publishedAt, updatedAt: a.updatedAt, readingMinutes: a.readingMinutes, cover: this.coverUrl(a), coverAlt: a.coverAlt || a.title, views: a.views, featured: a.featured, journal: a.journal || 'classico', frame: a.frame || 'simples', hasVideo: !!a.videoUrl, video: VideoLink.parse(a.videoUrl), breaking: a.breaking, allowComments: a.allowComments, sources: a.sources, language: a.language, translated: !!(tr && tr.title), body: t.body };
  }

  preview(ctx, input, lang) {
    const c = this.clean(input, ctx.user);
    const now = new Date().toISOString();
    const a = { id: 'previa', publicId: '000000', title: c.title || 'Título da notícia', subtitle: c.subtitle || '', summary: c.summary || '', body: c.body || [], categoryId: c.categoryId || '', tags: c.tags || [], authorId: ctx.user.id, kind: c.kind || 'noticia', scope: c.scope || 'angola', origin: 'humano', verification: c.verification || 'confirmado', publishedAt: now, updatedAt: now, readingMinutes: c.readingMinutes || 1, coverMediaId: c.coverMediaId || '', coverAlt: c.coverAlt || '', views: 0, featured: false, videoUrl: c.videoUrl || '', journal: c.journal || 'classico', frame: c.frame || 'simples', sources: c.sources || [], language: 'pt', allowComments: false, breaking: false, translations: {} };
    return this.present(a, lang);
  }

  card(a, lang) {
    const p = this.present(a, lang);
    delete p.body;
    return p;
  }

  publicList(opts, lang) {
    const where = (a) => a.status === 'publicado' && (!opts.categoryId || a.categoryId === opts.categoryId) && (!opts.scope || a.scope === opts.scope) && (!opts.kind || a.kind === opts.kind) && (!opts.authorId || a.authorId === opts.authorId) && (!opts.tag || (a.tags || []).includes(opts.tag)) && (!opts.video || !!a.videoUrl);
    const page = this.db.articles.page(where, { sort: opts.sort || '-publishedAt', page: opts.page || 1, limit: opts.limit || 12 });
    return { ...page, items: page.items.map((a) => this.card(a, lang)) };
  }

  byPublicId(publicId, user) {
    const a = this.db.articles.byUnique('publicId', String(publicId));
    if (!a) return null;
    if (a.status !== 'publicado' && !(user && this.authz.isStaff(user))) return null;
    return a;
  }

  related(a, lang, limit) {
    const rows = this.db.articles.find((x) => x.status === 'publicado' && x.id !== a.id && (x.categoryId === a.categoryId || (x.tags || []).some((t) => (a.tags || []).includes(t))), { sort: '-publishedAt', limit: limit || 4 });
    return rows.map((x) => this.card(x, lang));
  }
}

module.exports = ArticleService;
