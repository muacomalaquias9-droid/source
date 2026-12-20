'use strict';
const { RateLimitError } = require('../core/Errors');

class RateLimiter {
  constructor() {
    this.buckets = new Map();
    this.sweeper = setInterval(() => this.sweep(), 60000);
    this.sweeper.unref();
  }

  hit(key, limit, windowMs) {
    const now = Date.now();
    let b = this.buckets.get(key);
    if (!b || b.resetAt <= now) {
      b = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, b);
    }
    b.count++;
    if (b.count > limit) throw new RateLimitError(Math.ceil((b.resetAt - now) / 1000));
    return limit - b.count;
  }

  peek(key) {
    const b = this.buckets.get(key);
    return b && b.resetAt > Date.now() ? b.count : 0;
  }

  reset(key) {
    this.buckets.delete(key);
  }

  sweep() {
    const now = Date.now();
    for (const [k, b] of this.buckets) if (b.resetAt <= now) this.buckets.delete(k);
  }
}

module.exports = RateLimiter;
