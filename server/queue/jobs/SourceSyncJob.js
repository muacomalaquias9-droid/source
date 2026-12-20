'use strict';

class SourceSyncJob {
  constructor(s) { this.s = s; this.type = 'source.sync'; }

  async run(ctx) {
    const result = await this.s.sources.sync(ctx.job.payload.sourceId);
    ctx.log('recolhidos: ' + (result.added || 0));
    return result;
  }
}

module.exports = SourceSyncJob;
