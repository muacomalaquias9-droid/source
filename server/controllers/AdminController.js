'use strict';
const BaseController = require('./BaseController');
const { NotFoundError, ValidationError } = require('../core/Errors');

class AdminController extends BaseController {
  register(r) {
    const s = this.s;
    r.get('/cordenacao', (ctx) => this.shell(ctx));
    r.get('/cordenacao/:a', (ctx) => this.shell(ctx));
    r.get('/cordenacao/:a/:b', (ctx) => this.shell(ctx));
    r.get('/api/admin/painel', this.staff, (ctx) => this.dashboard(ctx));
    r.get('/api/admin/base-dados', this.staff, async (ctx) => this.ok(ctx, { state: await s.db.health() }));

    r.get('/api/admin/categorias', this.need('categorias.gerir'), (ctx) => this.ok(ctx, { items: s.categories.list(ctx.lang, true) }));
    r.post('/api/admin/categorias', this.need('categorias.gerir'), (ctx) => this.ok(ctx, { item: s.categories.save(ctx, null, ctx.body) }, 201));
    r.put('/api/admin/categorias/:id', this.need('categorias.gerir'), (ctx) => this.ok(ctx, { item: s.categories.save(ctx, ctx.params.id, ctx.body) }));
    r.delete('/api/admin/categorias/:id', this.need('categorias.gerir'), (ctx) => { s.categories.remove(ctx, ctx.params.id); this.ok(ctx, {}); });

    r.get('/api/admin/utilizadores', this.need('utilizadores.gerir'), (ctx) => this.ok(ctx, s.users.list(ctx.query)));
    r.post('/api/admin/utilizadores', this.need('utilizadores.gerir'), async (ctx) => this.ok(ctx, { item: await s.users.createStaff(ctx, ctx.body) }, 201));
    r.patch('/api/admin/utilizadores/:id', this.need('utilizadores.gerir'), (ctx) => this.ok(ctx, { item: s.users.update(ctx, ctx.params.id, ctx.body) }));
    r.post('/api/admin/utilizadores/:id/senha', this.need('utilizadores.gerir'), async (ctx) => { await s.users.resetPassword(ctx, ctx.params.id, ctx.body.password); this.ok(ctx, {}); });
    r.delete('/api/admin/utilizadores/:id', this.need('utilizadores.gerir'), (ctx) => { s.users.remove(ctx, ctx.params.id); this.ok(ctx, {}); });

    r.get('/api/admin/definicoes', this.need('definicoes.gerir'), (ctx) => this.ok(ctx, { groups: s.settings.grouped(false) }));
    r.put('/api/admin/definicoes', this.need('definicoes.gerir'), (ctx) => this.saveSettings(ctx));

    r.get('/api/admin/idiomas', this.need('definicoes.gerir'), (ctx) => this.ok(ctx, { languages: s.translations.languages(), coverage: s.translations.coverage() }));
    r.post('/api/admin/idiomas', this.need('definicoes.gerir'), (ctx) => { s.translations.addLanguage(ctx.body.code, ctx.body.name, !!ctx.body.rtl); s.audit.record(ctx, 'idioma.adicionar', ctx.body.code); this.ok(ctx, { languages: s.translations.languages() }, 201); });
    r.get('/api/admin/traducoes/:lang', this.need('definicoes.gerir'), (ctx) => this.ok(ctx, { strings: s.translations.bundle(ctx.params.lang), missing: s.translations.missing(ctx.params.lang) }));
    r.put('/api/admin/traducoes/:lang', this.need('definicoes.gerir'), (ctx) => { s.translations.set(ctx.params.lang, ctx.body.key, ctx.body.value); s.audit.record(ctx, 'traducao.editar', ctx.params.lang + ':' + ctx.body.key); this.ok(ctx, {}); });

    r.get('/api/admin/comentarios', this.need('comentarios.moderar'), (ctx) => this.ok(ctx, { items: s.comments.pending() }));
    r.post('/api/admin/comentarios/:id', this.need('comentarios.moderar'), (ctx) => { s.comments.moderate(ctx, ctx.params.id, ctx.body.status); this.ok(ctx, {}); });

    r.get('/api/admin/auditoria', this.need('auditoria.ver'), (ctx) => this.ok(ctx, { items: s.audit.recent(Math.min(parseInt(ctx.query.limit, 10) || 100, 300), ctx.query.nivel ? { level: ctx.query.nivel } : undefined) }));

    r.get('/api/admin/backups', this.need('backups.gerir'), async (ctx) => this.ok(ctx, await s.backups.status()));
    r.post('/api/admin/backups', this.need('backups.gerir'), async (ctx) => {
      if (s.backups.managed) { const entry = await s.backups.run('manual'); s.audit.record(ctx, 'backup.criar', entry.id); this.ok(ctx, { entry }, 201); return; }
      const job = s.queue.enqueue('backup.run', { origin: 'manual' }); s.audit.record(ctx, 'backup.pedir', job.id); this.ok(ctx, { job: job.id }, 202);
    });
    r.get('/api/admin/backups/:id/ficheiro', this.need('backups.gerir'), async (ctx) => {
      const buf = s.backups.managed ? await s.backups.download(ctx.params.id) : null;
      if (!buf) throw new NotFoundError();
      s.audit.record(ctx, 'backup.descarregar', ctx.params.id, {}, 'aviso');
      ctx.send(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment; filename="olho-' + ctx.params.id + '.bak"', 'Cache-Control': 'no-store' }, buf);
    });
    r.post('/api/admin/backups/:id/restaurar', this.need('backups.gerir'), async (ctx) => {
      if (!s.backups.managed) throw new ValidationError({ backup: 'restauro disponivel apenas com base de dados remota' });
      if (ctx.body.confirmar !== 'RESTAURAR') throw new ValidationError({ confirmar: 'escreva RESTAURAR para confirmar' });
      const result = await s.backups.restoreFrom(ctx.params.id);
      s.audit.record(ctx, 'backup.restaurar', ctx.params.id, result, 'critico');
      this.ok(ctx, { result });
    });
    r.post('/api/admin/backups/importar', this.need('backups.gerir'), async (ctx) => {
      if (!s.backups.managed) throw new ValidationError({ backup: 'importacao disponivel apenas com base de dados remota' });
      const buf = await ctx.readRaw(4 * 1024 * 1024);
      if (!buf.length) throw new ValidationError({ ficheiro: 'envie o ficheiro .bak' });
      const result = await s.backups.restore(buf);
      s.audit.record(ctx, 'backup.importar', '', result, 'critico');
      this.ok(ctx, { result });
    });
    r.delete('/api/admin/backups/:id', this.need('backups.gerir'), async (ctx) => { if (s.backups.managed) await s.backups.removeBackup(ctx.params.id); s.audit.record(ctx, 'backup.remover', ctx.params.id, {}, 'aviso'); this.ok(ctx, {}); });
    r.post('/api/admin/backups/verificar', this.need('backups.gerir'), (ctx) => this.ok(ctx, { result: s.backups.verify(String(ctx.body.folder || '')) }));
  }

  shell(ctx) {
    if (!ctx.user || !this.s.authz.isStaff(ctx.user)) {
      ctx.res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      ctx.html(this.s.views.render('entrar', { page: this.s.pages.build(ctx, { title: 'Coordenação', noindex: true }) }, ctx.lang));
      return;
    }
    const page = this.s.pages.build(ctx, { title: 'Painel' });
    ctx.html(this.s.views.render('admin', { page, permissions: this.s.authz.permissionsOf(ctx.user) }, ctx.lang));
  }

  dashboard(ctx) {
    const s = this.s;
    const out = { articles: s.articles.counts(), user: s.auth.serialize(ctx.user, true), permissions: s.authz.permissionsOf(ctx.user) };
    if (s.authz.can(ctx.user, 'ia.ver')) out.ia = s.ia.stats();
    if (s.authz.can(ctx.user, 'ia.ver')) out.jobs = s.queue.stats();
    if (s.authz.can(ctx.user, 'analytics.ver')) out.analytics = s.analytics.overview(7);
    if (s.authz.can(ctx.user, 'newsletter.ver')) out.subscribers = s.newsletters.subscriberCounts();
    if (s.authz.can(ctx.user, 'comentarios.moderar')) out.pendingComments = s.comments.pending().length;
    this.ok(ctx, out);
  }

  saveSettings(ctx) {
    const values = ctx.body.values;
    if (!values || typeof values !== 'object') throw new ValidationError({ message: 'valores em falta' });
    const changed = [];
    for (const [key, value] of Object.entries(values)) {
      if (!/^[a-z0-9_.]{2,60}$/.test(key)) continue;
      this.s.settings.set(key, value);
      changed.push(key);
    }
    this.s.audit.record(ctx, 'definicoes.editar', changed.join(','));
    this.ok(ctx, { groups: this.s.settings.grouped(false) });
  }
}

module.exports = AdminController;
