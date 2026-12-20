'use strict';
const { ValidationError, NotFoundError, ForbiddenError } = require('../core/Errors');
const Text = require('../core/Text');
const NewsletterTemplate = require('./NewsletterTemplate');

class NewsletterService {
  constructor(deps) {
    Object.assign(this, deps);
    this.template = new NewsletterTemplate();
    this.sectionMap = [
      { key: 'ciber', title: 'Ciberseguran\u00e7a', slugs: ['seguranca-digital'] },
      { key: 'tech', title: 'Tecnologia e IA', slugs: ['tecnologia', 'inteligencia-artificial', 'direito-digital'] },
      { key: 'energia', title: 'Economia e energia', slugs: ['energia', 'mineracao'] },
      { key: 'mundo', title: '\u00c1frica e internacional', slugs: ['geopolitica'] }
    ];
  }

  async subscribe(ctx, input) {
    ctx.limit('subscricao', 6, 3600000);
    const email = Text.clean(input.email, 160).toLowerCase();
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw new ValidationError({ email: 'e-mail invalido' });
    if (input.consent !== true && input.consent !== 'true' && input.consent !== 'on') throw new ValidationError({ consent: 'e necessario aceitar receber a newsletter' });
    const slugs = new Set(this.db.categories.snapshot().map((c) => c.slug));
    const topics = (Array.isArray(input.topics) ? input.topics : []).filter((t) => slugs.has(t)).slice(0, 8);
    const confirm = this.vault.token(24);
    const patch = { name: Text.clean(input.name, 80), topics, confirmHash: this.vault.sha256(confirm), confirmExpires: new Date(Date.now() + 48 * 36e5).toISOString(), consent: true, consentAt: new Date().toISOString(), consentIpHash: this.vault.sha256(ctx.ip).slice(0, 16), language: ctx.lang };
    let sub = this.db.subscribers.byUnique('email', email);
    if (sub && sub.status === 'ativo') return { status: 'ok' };
    if (sub) sub = this.db.subscribers.update(sub.id, { ...patch, status: 'pendente' });
    else sub = this.db.subscribers.insert({ email, ...patch, unsubToken: this.vault.token(20) });
    const link = this.config.siteUrl + '/newsletter/confirmar?t=' + confirm;
    const text = 'Ola' + (sub.name ? ' ' + sub.name : '') + ',\n\nPara confirmar a subscricao da Newsletter Quinzenal do O OLHO abra a ligacao abaixo (valida 48 horas):\n' + link + '\n\nSe nao pediu esta subscricao, ignore esta mensagem.';
    const html = '<p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">Ol&aacute;' + (sub.name ? ' ' + Text.escape(sub.name) : '') + ',</p><p style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">Para confirmar a subscri&ccedil;&atilde;o da <strong>Newsletter Quinzenal do O OLHO</strong>, clique no bot&atilde;o. A liga&ccedil;&atilde;o &eacute; v&aacute;lida durante 48 horas.</p><p><a href="' + Text.escape(link) + '" style="background:#0e7cff;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold">Confirmar subscri&ccedil;&atilde;o</a></p><p style="font-family:Arial,sans-serif;font-size:12px;color:#666">Se n&atilde;o pediu esta subscri&ccedil;&atilde;o, ignore esta mensagem.</p>';
    const row = this.mail.queue({ kind: 'confirmacao', subscriberId: sub.id, to: email, subject: 'Confirme a sua subscricao | O OLHO', html, text });
    this.queue.enqueue('email.send', { outboxId: row.id }, { dedupeKey: 'email:' + row.id });
    return { status: 'ok', mailConfigured: this.mail.configured() };
  }

  confirm(token) {
    const sub = this.db.subscribers.find({ confirmHash: this.vault.sha256(String(token || '')) })[0];
    if (!sub || !sub.confirmExpires || new Date(sub.confirmExpires) < new Date()) return null;
    return this.db.subscribers.update(sub.id, { status: 'ativo', confirmedAt: new Date().toISOString(), confirmHash: '', confirmExpires: '' });
  }

  unsubscribe(token) {
    const sub = this.db.subscribers.byUnique('unsubToken', String(token || ''));
    if (!sub) return null;
    return this.db.subscribers.update(sub.id, { status: 'cancelado', unsubscribedAt: new Date().toISOString() });
  }

  subscribers(query) {
    const q = Text.clean(query.q, 60).toLowerCase();
    const page = this.db.subscribers.page((s) => (!query.status || s.status === query.status) && (!q || s.email.includes(q) || s.name.toLowerCase().includes(q)), { sort: '-createdAt', page: Number(query.page) || 1, limit: 30 });
    return { ...page, items: page.items.map((s) => ({ id: s.id, email: s.email, name: s.name, topics: s.topics, status: s.status, consentAt: s.consentAt, confirmedAt: s.confirmedAt, unsubscribedAt: s.unsubscribedAt, lastSentAt: s.lastSentAt, failures: s.failures })) };
  }

  subscriberCounts() {
    const rows = this.db.subscribers.snapshot();
    const c = (s) => rows.filter((r) => r.status === s).length;
    return { active: c('ativo'), pending: c('pendente'), unsubscribed: c('cancelado'), invalid: c('invalido'), total: rows.length };
  }

  score(a) {
    return (a.featured ? 3 : 0) + (a.breaking ? 2 : 0) + Math.log10(1 + a.views) + (['investigacao', 'analise', 'reportagem', 'especializado'].includes(a.kind) ? 1.5 : 0) + (a.scope === 'angola' ? 1 : a.scope === 'africa' ? 0.5 : 0);
  }

  prepare() {
    const last = this.db.newsletters.find({}, { sort: '-edition', limit: 1 })[0];
    const end = new Date();
    const days = this.settings.get('newsletter.intervaloDias', 15);
    const start = last && last.periodEnd ? new Date(last.periodEnd) : new Date(Date.now() - days * 864e5);
    const articles = this.db.articles.find((a) => a.status === 'publicado' && new Date(a.publishedAt) >= start && new Date(a.publishedAt) <= end);
    if (!articles.length) return null;
    const cats = {};
    for (const c of this.db.categories.snapshot()) cats[c.id] = c.slug;
    const ranked = articles.map((a) => ({ a, s: this.score(a) })).sort((x, y) => y.s - x.s).map((x) => x.a);
    const used = new Set();
    const item = (a) => ({ articleId: a.id, title: a.title, summary: Text.truncate(a.summary || a.subtitle || '', 220), url: this.config.siteUrl + '/pagina=?' + a.publicId });
    const main = ranked.slice(0, 3);
    main.forEach((a) => used.add(a.id));
    const sections = [{ key: 'principais', title: 'Principais hist\u00f3rias', items: main.map(item) }];
    for (const def of this.sectionMap) {
      const items = ranked.filter((a) => !used.has(a.id) && (def.slugs.includes(cats[a.categoryId]) || (def.key === 'mundo' && a.scope !== 'angola'))).slice(0, 3);
      items.forEach((a) => used.add(a.id));
      sections.push({ key: def.key, title: def.title, items: items.map(item) });
    }
    const analysis = ranked.find((a) => ['analise', 'opiniao', 'especializado', 'investigacao'].includes(a.kind) && !used.has(a.id)) || ranked.find((a) => ['analise', 'opiniao', 'especializado', 'investigacao'].includes(a.kind));
    const fmt = (d) => Text.formatDate(d.toISOString(), 'pt');
    const edition = (last ? last.edition : 0) + 1;
    const n = this.db.newsletters.insert({ edition, title: 'O essencial das \u00faltimas duas semanas', intro: 'Nesta edi\u00e7\u00e3o reunimos ' + articles.length + ' artigo(s) publicados entre ' + fmt(start) + ' e ' + fmt(end) + ', com sele\u00e7\u00e3o proposta pelo O OLHO IA e validada pela reda\u00e7\u00e3o.', sections, analysisPick: analysis ? item(analysis) : {}, status: 'em_aprovacao', periodStart: start.toISOString(), periodEnd: end.toISOString(), origin: 'ia' });
    this.settings.set('newsletter.ultimaGeracao', new Date().toISOString());
    this.bus.emit('newsletter:aprovacao', n);
    return n;
  }

  preview(id) {
    const n = this.db.newsletters.get(id);
    if (!n) throw new NotFoundError();
    return this.template.render(n, { site: this.config.siteUrl, track: (u) => u, unsubscribe: this.config.siteUrl + '/newsletter/cancelar?t=PREVIA', pixel: this.config.siteUrl + '/img/pixel.gif', name: '' });
  }

  update(ctx, id, input) {
    const n = this.db.newsletters.get(id);
    if (!n) throw new NotFoundError();
    if (!['rascunho', 'em_aprovacao'].includes(n.status)) throw new ForbiddenError('Edicao ja aprovada; volte a rascunho para editar');
    const patch = { title: Text.clean(input.title, 160) || n.title, intro: Text.multiline(input.intro, 1200) };
    if (Array.isArray(input.sections)) patch.sections = input.sections.slice(0, 8).map((s) => ({ key: Text.clean(s.key, 20), title: Text.clean(s.title, 80), items: (s.items || []).slice(0, 8).map((i) => ({ articleId: Text.clean(i.articleId, 20), title: Text.clean(i.title, 200), summary: Text.clean(i.summary, 260), url: Text.safeUrl(i.url) })).filter((i) => i.url && i.title) }));
    return this.db.newsletters.update(id, patch);
  }

  transition(ctx, id, action, payload) {
    const n = this.db.newsletters.get(id);
    if (!n) throw new NotFoundError();
    const p = payload || {};
    if (action === 'aprovar' && n.status === 'em_aprovacao') return this.db.newsletters.update(id, { status: 'aprovada', approvedBy: ctx.user.id, approvedAt: new Date().toISOString() });
    if (action === 'rascunho' && ['em_aprovacao', 'aprovada', 'agendada'].includes(n.status)) return this.db.newsletters.update(id, { status: 'rascunho', approvedBy: '', approvedAt: '', scheduledAt: '' });
    if (action === 'submeter' && n.status === 'rascunho') return this.db.newsletters.update(id, { status: 'em_aprovacao' });
    if (action === 'agendar' && n.status === 'aprovada') {
      const when = new Date(p.scheduledAt);
      if (Number.isNaN(when.getTime()) || when < new Date()) throw new ValidationError({ scheduledAt: 'indique uma data futura' });
      return this.db.newsletters.update(id, { status: 'agendada', scheduledAt: when.toISOString() });
    }
    if (action === 'enviar' && ['aprovada', 'agendada'].includes(n.status)) return this.dispatch(n.id);
    throw new ForbiddenError('Transicao nao permitida: ' + n.status + ' -> ' + action);
  }

  dispatch(id) {
    const n = this.db.newsletters.get(id);
    if (!n.approvedBy) throw new ForbiddenError('A newsletter exige aprovacao editorial antes do envio');
    const subs = this.db.subscribers.find({ status: 'ativo' });
    let queued = 0;
    for (const s of subs) {
      const sections = s.topics.length ? n.sections.filter((sec) => sec.key === 'principais' || this.sectionMap.some((d) => d.key === sec.key && d.slugs.some((slug) => s.topics.includes(slug)))) : n.sections;
      const trackId = this.vault.token(18);
      const sign = (u) => this.vault.hmac(trackId + '|' + u).slice(0, 22);
      const track = (u) => this.config.siteUrl + '/t/c/' + trackId + '?u=' + encodeURIComponent(u) + '&s=' + sign(u);
      const rendered = this.template.render({ ...n, sections }, { site: this.config.siteUrl, track, unsubscribe: this.config.siteUrl + '/newsletter/cancelar?t=' + s.unsubToken, pixel: this.config.siteUrl + '/t/o/' + trackId + '.gif', name: s.name });
      this.db.outbox.insert({ kind: 'newsletter', newsletterId: id, subscriberId: s.id, to: s.email, subject: 'O OLHO #' + n.edition + ' \u2014 ' + n.title, html: rendered.html, text: rendered.text, trackId });
      queued++;
    }
    const updated = this.db.newsletters.update(id, { status: queued ? 'a_enviar' : 'enviada', recipients: queued, sentAt: queued ? '' : new Date().toISOString() });
    if (queued) this.queue.enqueue('newsletter.send', { newsletterId: id }, { dedupeKey: 'nl:' + id });
    return updated;
  }

  finalize() {
    for (const n of this.db.newsletters.find({ status: 'a_enviar' })) {
      const open = this.db.outbox.count((o) => o.newsletterId === n.id && ['fila', 'sem_smtp', 'enviando'].includes(o.status));
      if (open === 0) this.db.newsletters.update(n.id, { status: this.db.outbox.count((o) => o.newsletterId === n.id && o.status === 'aceite') ? 'enviada' : 'falhou', sentAt: new Date().toISOString() });
    }
  }

  dueScheduled() {
    return this.db.newsletters.find({ status: 'agendada', scheduledAt: { $lte: new Date().toISOString() } });
  }

  shouldPrepare() {
    const lastGen = this.settings.get('newsletter.ultimaGeracao', '');
    const days = this.settings.get('newsletter.intervaloDias', 15);
    const pending = this.db.newsletters.count((n) => ['rascunho', 'em_aprovacao', 'aprovada', 'agendada'].includes(n.status));
    return !pending && (!lastGen || Date.now() - new Date(lastGen).getTime() >= days * 864e5);
  }

  track(kind, trackId, url, sig) {
    const row = this.db.outbox.byUnique('trackId', trackId);
    if (!row) return null;
    if (kind === 'open') { this.db.outbox.update(row.id, { opens: row.opens + 1, openedAt: row.openedAt || new Date().toISOString() }); return true; }
    if (!this.vault.safeEqual(this.vault.hmac(trackId + '|' + url).slice(0, 22), String(sig || ''))) return null;
    this.db.outbox.update(row.id, { clicks: row.clicks + 1 });
    return url;
  }
}

module.exports = NewsletterService;
