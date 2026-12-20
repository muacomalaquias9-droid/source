'use strict';
const BaseController = require('./BaseController');

class AnalyticsAdminController extends BaseController {
  register(r) {
    r.get('/api/admin/analytics', this.need('analytics.ver'), (ctx) => this.ok(ctx, { data: this.s.analytics.overview(Math.min(Math.max(parseInt(ctx.query.dias, 10) || 7, 1), 90)) }));
  }
}

module.exports = AnalyticsAdminController;
