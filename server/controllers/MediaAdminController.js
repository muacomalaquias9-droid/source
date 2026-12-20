'use strict';
const BaseController = require('./BaseController');

class MediaAdminController extends BaseController {
  register(r) {
    const s = this.s;
    const g = this.need('media.gerir');
    r.get('/api/admin/media', g, (ctx) => this.ok(ctx, { ...s.media.list(ctx.query), stats: s.media.stats() }));
    r.post('/api/admin/media/carregar', g, async (ctx) => this.ok(ctx, { item: await s.media.upload(ctx) }, 201));
    r.post('/api/admin/media/incorporar', g, (ctx) => this.ok(ctx, { item: s.media.embed(ctx, ctx.body) }, 201));
    r.put('/api/admin/media/:id', g, (ctx) => this.ok(ctx, { item: s.media.update(ctx, ctx.params.id, ctx.body) }));
    r.get('/api/admin/media/:id/uso', g, (ctx) => this.ok(ctx, { usage: s.media.usage(ctx.params.id) }));
    r.delete('/api/admin/media/:id', g, async (ctx) => { await s.media.remove(ctx, ctx.params.id); this.ok(ctx, {}); });
  }
}

module.exports = MediaAdminController;
