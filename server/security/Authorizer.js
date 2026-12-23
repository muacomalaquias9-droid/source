'use strict';
const { UnauthorizedError, ForbiddenError } = require('../core/Errors');

class Authorizer {
  static matrix = {
    admin: ['*'],
    moderador: ['artigos.escrever', 'artigos.publicar', 'media.gerir', 'comentarios.moderar', 'redacao.ver', 'analytics.ver', 'categorias.gerir', 'newsletter.ver'],
    editor: ['artigos.escrever', 'artigos.publicar', 'ia.ver', 'ia.rever', 'fontes.ver', 'fontes.gerir', 'newsletter.ver', 'newsletter.aprovar', 'media.gerir', 'categorias.gerir', 'analytics.ver', 'comentarios.moderar', 'redacao.ver'],
    jornalista: ['artigos.escrever', 'ia.ver', 'fontes.ver', 'media.gerir', 'redacao.ver', 'analytics.ver'],
    leitor: []
  };

  can(user, permission) {
    if (!user || user.status !== 'ativo') return false;
    const list = Authorizer.matrix[user.role] || [];
    return list.includes('*') || list.includes(permission);
  }

  isStaff(user) {
    return !!user && user.status === 'ativo' && user.role !== 'leitor';
  }

  require(ctx, permission) {
    if (!ctx.user) throw new UnauthorizedError();
    if (!this.can(ctx.user, permission)) throw new ForbiddenError();
  }

  permissionsOf(user) {
    const list = Authorizer.matrix[user.role] || [];
    return list.includes('*') ? ['*'] : list;
  }

  guard(permission) {
    return (ctx) => this.require(ctx, permission);
  }

  user() {
    return (ctx) => { if (!ctx.user) throw new UnauthorizedError(); };
  }

  staff() {
    return (ctx) => {
      if (!ctx.user) throw new UnauthorizedError();
      if (!this.isStaff(ctx.user)) throw new ForbiddenError();
    };
  }
}

module.exports = Authorizer;
