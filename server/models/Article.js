'use strict';

class Article {
  static collection = 'articles';
  static statuses = ['rascunho', 'revisao', 'aprovado', 'agendado', 'publicado', 'rejeitado', 'arquivado'];
  static kinds = ['noticia', 'reportagem', 'entrevista', 'analise', 'opiniao', 'especializado', 'investigacao', 'pesquisa', 'explicador', 'video'];
  static scopes = ['angola', 'africa', 'internacional'];
  static fields = {
    publicId: { type: 'string', required: true, unique: true },
    slug: { type: 'string', required: true, max: 140, index: true },
    title: { type: 'string', required: true, min: 5, max: 180 },
    subtitle: { type: 'string', max: 260, default: '' },
    summary: { type: 'string', max: 600, default: '' },
    body: { type: 'array', default: [] },
    categoryId: { type: 'string', required: true, index: true },
    tags: { type: 'array', default: [], max: 12 },
    authorId: { type: 'string', required: true, index: true },
    status: { type: 'string', enum: Article.statuses, default: 'rascunho', index: true },
    kind: { type: 'string', enum: Article.kinds, default: 'noticia' },
    scope: { type: 'string', enum: Article.scopes, default: 'angola' },
    language: { type: 'string', max: 8, default: 'pt' },
    coverTheme: { type: 'string', max: 30, default: '' },
    coverMediaId: { type: 'string', default: '' },
    journal: { type: 'string', enum: ['classico', 'moderno', 'revista', 'tabloide'], default: 'classico' },
    frame: { type: 'string', enum: ['nenhuma', 'simples', 'dupla', 'destaque'], default: 'simples' },
    videoUrl: { type: 'string', max: 300, default: '' },
    coverAlt: { type: 'string', max: 200, default: '' },
    seoTitle: { type: 'string', max: 70, default: '' },
    seoDescription: { type: 'string', max: 170, default: '' },
    canonical: { type: 'string', max: 300, default: '' },
    publishedAt: { type: 'string', default: '' },
    scheduledAt: { type: 'string', default: '' },
    sources: { type: 'array', default: [], max: 30 },
    origin: { type: 'string', enum: ['humano', 'ia'], default: 'humano' },
    draftId: { type: 'string', default: '' },
    topicId: { type: 'string', default: '' },
    version: { type: 'number', default: 1 },
    views: { type: 'number', default: 0 },
    readingMinutes: { type: 'number', default: 1 },
    translations: { type: 'object', default: {} },
    featured: { type: 'boolean', default: false },
    breaking: { type: 'boolean', default: false },
    allowComments: { type: 'boolean', default: true },
    reviewerId: { type: 'string', default: '' },
    reviewNote: { type: 'string', max: 500, default: '' },
    verification: { type: 'string', enum: ['confirmado', 'alegacao', 'nao_verificado', 'analise', 'opiniao'], default: 'nao_verificado' }
  };
}

module.exports = Article;
