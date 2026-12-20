'use strict';

class TrendsRefreshJob {
  constructor(s) { this.s = s; this.type = 'trends.refresh'; }

  async run() {
    const t = this.s.ia.computeTrends();
    return { trending: t.trending.length, emerging: t.emerging.length };
  }
}

module.exports = TrendsRefreshJob;
