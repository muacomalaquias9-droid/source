'use strict';

class Media {
  static collection = 'media';
  static kinds = ['imagem', 'capa', 'galeria', 'video', 'externo', 'autor', 'grafico'];
  static fields = {
    kind: { type: 'string', enum: Media.kinds, default: 'imagem', index: true },
    filename: { type: 'string', max: 200, default: '' },
    storedName: { type: 'string', max: 100, default: '' },
    mime: { type: 'string', max: 80, default: '' },
    bytes: { type: 'number', default: 0 },
    width: { type: 'number', default: 0 },
    height: { type: 'number', default: 0 },
    hash: { type: 'string', max: 80, default: '' },
    embedUrl: { type: 'string', max: 400, default: '' },
    alt: { type: 'string', max: 250, default: '' },
    caption: { type: 'string', max: 400, default: '' },
    attribution: { type: 'string', max: 200, default: '' },
    uploaderId: { type: 'string', default: '' },
    gallery: { type: 'string', max: 80, default: '', index: true }
  };
}

module.exports = Media;
