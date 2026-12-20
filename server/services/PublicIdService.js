'use strict';
const crypto = require('node:crypto');

class PublicIdService {
  constructor(db) {
    this.db = db;
  }

  next(collection, field, digits) {
    let size = digits || 6;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (attempt === 30) size++;
      const min = 10 ** (size - 1);
      const id = String(crypto.randomInt(min, min * 10));
      if (!this.db[collection].byUnique(field, id)) return id;
    }
    return String(Date.now());
  }
}

module.exports = PublicIdService;
