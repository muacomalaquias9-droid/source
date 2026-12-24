'use strict';
const Reaction = require('../models/Reaction');
const { ValidationError } = require('../core/Errors');

class SocialService {
  constructor(deps) {
    Object.assign(this, deps);
    this.cookie = 'olho_disp';
  }

  device(ctx) {
    let id = ctx.cookie(this.cookie);
    if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
      id = this.vault.token(18);
      ctx.cookies[this.cookie] = id;
      ctx.setCookie(this.cookie, id, { maxAge: 86400 * 365 * 3, httpOnly: true, sameSite: 'Lax', secure: this.config.secureCookies });
    }
    return this.vault.hmac('dispositivo:' + id);
  }

  totals(articleId) {
    const counts = Object.fromEntries(Reaction.types.map((t) => [t, 0]));
    let total = 0;
    for (const r of this.db.reactions.find({ articleId })) { counts[r.type]++; total++; }
    return { counts, total };
  }

  state(ctx, article) {
    const mine = this.db.reactions.byUnique('key', article.id + ':' + this.device(ctx));
    return { ...this.totals(article.id), mine: mine ? mine.type : '' };
  }

  react(ctx, article, type) {
    if (!Reaction.types.includes(type)) throw new ValidationError({ type: 'reaccao invalida' });
    ctx.limit('reagir', 40, 600000);
    const key = article.id + ':' + this.device(ctx);
    if (!this.db.reactions.byUnique('key', key)) this.db.reactions.insert({ key, articleId: article.id, type });
    return this.state(ctx, article);
  }

  summary(articleId) {
    return { likes: this.db.reactions.count({ articleId }), replies: this.db.comments.count({ articleId, status: 'aprovado' }) };
  }
}

module.exports = SocialService;
