'use strict';

class EventBus {
  constructor() {
    this.handlers = new Map();
  }

  on(topic, handler) {
    if (!this.handlers.has(topic)) this.handlers.set(topic, new Set());
    this.handlers.get(topic).add(handler);
    return () => this.handlers.get(topic).delete(handler);
  }

  emit(topic, payload) {
    for (const key of [topic, '*']) {
      for (const handler of this.handlers.get(key) || []) {
        try { handler(payload, topic); } catch (e) { /* isolated listener */ }
      }
    }
  }
}

module.exports = EventBus;
