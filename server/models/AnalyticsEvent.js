'use strict';

class AnalyticsEvent {
  static collection = 'events';
  static fields = {
    type: { type: 'string', required: true, index: true },
    day: { type: 'string', required: true, index: true },
    path: { type: 'string', max: 300, default: '' },
    articleId: { type: 'string', default: '', index: true },
    categorySlug: { type: 'string', max: 60, default: '' },
    visitor: { type: 'string', max: 40, default: '' },
    referrer: { type: 'string', max: 120, default: '' },
    medium: { type: 'string', max: 30, default: 'direto' },
    duration: { type: 'number', default: 0 },
    term: { type: 'string', max: 120, default: '' },
    device: { type: 'string', max: 20, default: '' },
    language: { type: 'string', max: 8, default: '' },
    results: { type: 'number', default: 0 }
  };
}

module.exports = AnalyticsEvent;
