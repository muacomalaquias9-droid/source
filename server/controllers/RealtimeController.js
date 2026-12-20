'use strict';
const BaseController = require('./BaseController');

class RealtimeController extends BaseController {
  register(r) {
    r.get('/api/tempo-real', (ctx) => {
      if (this.s.config.serverless) { ctx.noContent(); return; }
      ctx.limit('sse', 30, 60000);
      this.s.hub.attach(ctx, { userId: ctx.user ? ctx.user.id : '', staff: !!ctx.user && this.s.authz.isStaff(ctx.user) });
    });
  }
}

module.exports = RealtimeController;
