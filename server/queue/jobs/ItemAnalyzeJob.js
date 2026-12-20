'use strict';

class ItemAnalyzeJob {
  constructor(s) { this.s = s; this.type = 'item.analyze'; }

  async run(ctx) {
    const { ia, db, settings, queue } = this.s;
    const id = ctx.job.payload.itemId;
    let result;
    try {
      result = ia.analyzeItem(id);
    } catch (err) {
      db.items.update(id, { status: 'erro', analysisError: String(err.message).slice(0, 280) });
      ia.counters.errors++;
      throw err;
    }
    if (!result) return { skipped: true };
    if (settings.get('ia.rascunhosAutomaticos', true)) {
      const topic = db.topics.get(result.topicId);
      const pending = db.drafts.count({ status: 'pendente' });
      if (topic && !topic.draftId && topic.priority >= 55 && pending < 25 && ['seguranca-digital', 'inteligencia-artificial', 'direito-digital', 'tecnologia', 'mineracao', 'energia', 'geopolitica'].includes(topic.categorySlug)) queue.enqueue('draft.generate', { topicId: topic.id }, { dedupeKey: 'rascunho:' + topic.id });
    }
    return result;
  }
}

module.exports = ItemAnalyzeJob;
