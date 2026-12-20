'use strict';

class DraftGenerateJob {
  constructor(s) { this.s = s; this.type = 'draft.generate'; }

  async run(ctx) {
    const draft = this.s.ia.composeDraft(ctx.job.payload.topicId);
    return draft ? { draftId: draft.id } : { skipped: true };
  }
}

module.exports = DraftGenerateJob;
