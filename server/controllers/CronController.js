'use strict';
const BaseController = require('./BaseController');
const { AppError } = require('../core/Errors');

class CronController extends BaseController {
  register(r) {
    r.get('/api/cron/tick', (ctx) => this.tick(ctx));
  }

  authorized(ctx) {
    const secret = this.s.config.get('CRON_SECRET', '');
    if (!secret) return false;
    const sent = String(ctx.header('authorization')).replace(/^Bearer\s+/i, '');
    return this.s.vault.safeEqual(this.s.vault.sha256(sent), this.s.vault.sha256(secret));
  }

  async tick(ctx) {
    if (!this.authorized(ctx)) throw new AppError(401, 'nao_autorizado', 'Nao autorizado');
    const { scheduler, worker } = this.s;
    scheduler.last = {};
    scheduler.tick();
    const processed = await worker.drain(this.s.config.int('CRON_ORCAMENTO_MS', 40000));
    this.ok(ctx, { processed });
  }
}

module.exports = CronController;
