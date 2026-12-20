'use strict';

class AppError extends Error {
  constructor(status, code, message, fields) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.fields = fields || null;
  }
}

class ValidationError extends AppError {
  constructor(fields, message) {
    super(422, 'validacao', message || 'Dados invalidos', fields);
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super(404, 'nao_encontrado', message || 'Recurso nao encontrado');
  }
}

class ForbiddenError extends AppError {
  constructor(message) {
    super(403, 'proibido', message || 'Acesso negado');
  }
}

class UnauthorizedError extends AppError {
  constructor(message) {
    super(401, 'nao_autenticado', message || 'Sessao necessaria');
  }
}

class ConflictError extends AppError {
  constructor(message, fields) {
    super(409, 'conflito', message || 'Registo duplicado', fields);
  }
}

class RateLimitError extends AppError {
  constructor(retryAfter) {
    super(429, 'limite', 'Demasiados pedidos. Tente mais tarde.');
    this.retryAfter = retryAfter || 60;
  }
}

module.exports = { AppError, ValidationError, NotFoundError, ForbiddenError, UnauthorizedError, ConflictError, RateLimitError };
