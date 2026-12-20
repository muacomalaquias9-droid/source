'use strict';
const BaseController = require('./BaseController');

class SourceController extends BaseController {
  register(r) {
    const s = this.s;
    r.get('/api/admin/fontes', this.need('fontes.ver'), (ctx) => this.ok(ctx, { items: s.db.sources.find({}, { sort: 'name' }).map((x) => s.sources.view(x)), health: s.sources.health() }));
    r.post('/api/admin/fontes', this.need('fontes.gerir'), (ctx) => this.ok(ctx, { item: s.sources.save(ctx, null, ctx.body) }, 201));
    r.put('/api/admin/fontes/:id', this.need('fontes.gerir'), (ctx) => this.ok(ctx, { item: s.sources.save(ctx, ctx.params.id, ctx.body) }));
    r.delete('/api/admin/fontes/:id', this.need('fontes.gerir'), (ctx) => { s.sources.remove(ctx, ctx.params.id); this.ok(ctx, {}); });
    r.post('/api/admin/fontes/:id/testar', this.need('fontes.gerir'), async (ctx) => this.ok(ctx, { result: await s.sources.test(ctx, ctx.params.id) }));
    r.post('/api/admin/fontes/:id/sincronizar', this.need('fontes.gerir'), (ctx) => this.ok(ctx, { job: s.queue.enqueue('source.sync', { sourceId: ctx.params.id }).id }, 202));
  }
}

module.exports = SourceController;
