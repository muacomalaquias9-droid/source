'use strict';

class PublishDueJob {
  constructor(s) { this.s = s; this.type = 'articles.publish_due'; }

  async run() {
    return { published: this.s.articles.publishDue() };
  }
}

module.exports = PublishDueJob;
