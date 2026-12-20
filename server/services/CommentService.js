'use strict';
const { ForbiddenError, NotFoundError, ValidationError } = require('../core/Errors');
const Text = require('../core/Text');

class CommentService {
  constructor(deps) {
    Object.assign(this, deps);
    this.emojis = ['\ud83d\udc4d', '\u2764\ufe0f', '\ud83d\ude2e', '\ud83d\udc4f', '\ud83d\ude22'];
  }

  view(c, viewer) {
    const u = this.db.users.peek(c.userId);
    const reactions = Object.entries(c.reactions || {}).map(([emoji, users]) => ({ emoji, count: users.length, mine: !!viewer && users.includes(viewer.id) })).filter((r) => r.count);
    return { id: c.id, parentId: c.parentId, text: c.text, createdAt: c.createdAt, status: c.status, author: u ? { name: u.name, username: u.username, url: '/perfil=?' + u.publicId, avatarColor: u.avatarColor } : { name: '-', username: '', url: '', avatarColor: '#888888' }, reactions, mine: !!viewer && viewer.id === c.userId };
  }

  list(articleId, viewer, sort) {
    const rows = this.db.comments.find({ articleId, status: 'aprovado' }, { sort: 'createdAt' }).map((c) => this.view(c, viewer));
    if (sort === 'popular') rows.sort((a, b) => b.reactions.reduce((s, r) => s + r.count, 0) - a.reactions.reduce((s, r) => s + r.count, 0));
    else rows.reverse();
    return rows;
  }

  create(ctx, articleId, text, parentId) {
    ctx.limit('comentario', 10, 600000);
    const article = this.db.articles.peek(articleId);
    if (!article || article.status !== 'publicado' || !article.allowComments) throw new ForbiddenError('Comentarios indisponiveis');
    const clean = Text.multiline(text, 1200);
    if (clean.length < 2) throw new ValidationError({ text: 'escreva um comentario' });
    if (parentId) { const p = this.db.comments.peek(parentId); if (!p || p.articleId !== articleId) throw new NotFoundError(); }
    const mentions = [...new Set([...clean.matchAll(/@([a-z0-9._-]{3,30})/g)].map((m) => m[1]))].slice(0, 5);
    const moderated = this.settings.get('comentarios.moderacao', false) && !this.authz.isStaff(ctx.user);
    const c = this.db.comments.insert({ articleId, userId: ctx.user.id, parentId: parentId || '', text: clean, mentions, status: moderated ? 'pendente' : 'aprovado' });
    for (const name of mentions) { const u = this.db.users.byUnique('username', name); if (u && u.id !== ctx.user.id && u.prefs.notificacoes) this.notifications.notifyUser(u.id, 'mencao', ctx.user.name + ' mencionou-o', Text.truncate(clean, 120), '/pagina=?' + article.publicId); }
    if (!moderated) this.hub.publish('comentario', { artigo: article.publicId }, { type: 'publico' });
    return { comment: this.view(c, ctx.user), pending: moderated };
  }

  react(ctx, id, emoji) {
    if (!this.emojis.includes(emoji)) throw new ValidationError({ emoji: 'reaccao invalida' });
    ctx.limit('reaccao', 60, 600000);
    const c = this.db.comments.get(id);
    if (!c || c.status !== 'aprovado') throw new NotFoundError();
    const reactions = c.reactions || {};
    const list = new Set(reactions[emoji] || []);
    if (list.has(ctx.user.id)) list.delete(ctx.user.id); else list.add(ctx.user.id);
    reactions[emoji] = [...list];
    return this.view(this.db.comments.update(id, { reactions }), ctx.user);
  }

  remove(ctx, id) {
    const c = this.db.comments.get(id);
    if (!c) throw new NotFoundError();
    if (c.userId !== ctx.user.id && !this.authz.can(ctx.user, 'comentarios.moderar')) throw new ForbiddenError();
    this.db.comments.update(id, { status: 'removido' });
    this.audit.record(ctx, 'comentario.remover', id);
  }

  moderate(ctx, id, status) {
    if (!['aprovado', 'removido'].includes(status)) throw new ValidationError({ status: 'invalido' });
    this.db.comments.update(id, { status });
    this.audit.record(ctx, 'comentario.moderar', id, { status });
  }

  pending() {
    return this.db.comments.find({ status: 'pendente' }, { sort: 'createdAt', limit: 50 }).map((c) => ({ ...this.view(c), articleId: c.articleId }));
  }
}

module.exports = CommentService;
