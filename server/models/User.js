'use strict';

class User {
  static collection = 'users';
  static roles = ['admin', 'moderador', 'editor', 'jornalista', 'leitor'];
  static fields = {
    publicId: { type: 'string', required: true, unique: true },
    email: { type: 'string', required: true, unique: true, max: 160, pattern: /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/ },
    name: { type: 'string', required: true, min: 2, max: 80 },
    username: { type: 'string', required: true, unique: true, min: 3, max: 30, pattern: /^[a-z0-9._-]+$/ },
    passwordHash: { type: 'string', required: true },
    role: { type: 'string', enum: User.roles, default: 'leitor', index: true },
    status: { type: 'string', enum: ['ativo', 'suspenso'], default: 'ativo' },
    bio: { type: 'string', max: 400, default: '' },
    headline: { type: 'string', max: 80, default: '' },
    avatarColor: { type: 'string', max: 20, default: '#0e7cff' },
    avatarMediaId: { type: 'string', default: '' },
    language: { type: 'string', max: 8, default: 'pt' },
    theme: { type: 'string', enum: ['escuro', 'claro', 'auto'], default: 'auto' },
    failedLogins: { type: 'number', default: 0 },
    lockedUntil: { type: 'string', default: '' },
    lastLoginAt: { type: 'string', default: '' },
    passwordChangedAt: { type: 'string', default: '' },
    mustChangePassword: { type: 'boolean', default: false },
    prefs: { type: 'object', default: { notificacoes: true, perfilPublico: true, mostrarEmail: false } }
  };
}

module.exports = User;
