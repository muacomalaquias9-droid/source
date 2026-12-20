'use strict';
const { NotFoundError, ValidationError } = require('../core/Errors');
const Text = require('../core/Text');

class CategoryService {
  constructor(db, audit) {
    this.db = db;
    this.audit = audit;
  }

  list(lang, includeInactive) {
    const rows = this.db.categories.find(includeInactive ? {} : { active: true }, { sort: 'order' });
    return rows.map((c) => this.localize(c, lang));
  }

  localize(c, lang) {
    const tr = (c.translations || {})[lang] || {};
    return { id: c.id, slug: c.slug, name: tr.name || c.name, description: tr.description || c.description, icon: c.icon, color: c.color, theme: c.theme, order: c.order, active: c.active, url: '/secao=?' + c.slug, translations: c.translations };
  }

  bySlug(slug, lang) {
    const c = this.db.categories.byUnique('slug', String(slug || '').toLowerCase());
    return c ? this.localize(c, lang) : null;
  }

  save(ctx, id, input) {
    const data = {
      name: Text.clean(input.name, 80),
      description: Text.clean(input.description, 300),
      icon: Text.clean(input.icon, 40) || 'olho',
      color: /^#[0-9a-f]{6}$/i.test(input.color || '') ? input.color : '#0e7cff',
      order: Number(input.order) || 0,
      active: input.active !== false
    };
    if (input.translations && typeof input.translations === 'object') {
      const tr = {};
      for (const [lang, v] of Object.entries(input.translations)) if (/^[a-z]{2}$/.test(lang) && v && typeof v === 'object') tr[lang] = { name: Text.clean(v.name, 80), description: Text.clean(v.description, 300) };
      data.translations = tr;
    }
    if (!data.name) throw new ValidationError({ name: 'obrigatorio' });
    let row;
    if (id) {
      row = this.db.categories.update(id, data);
      if (!row) throw new NotFoundError();
    } else {
      row = this.db.categories.insert({ ...data, slug: Text.slugify(input.slug || data.name, 60), theme: Text.clean(input.theme, 30) || 'rede' });
    }
    this.audit.record(ctx, id ? 'categoria.alterar' : 'categoria.criar', row.id);
    return this.localize(row, 'pt');
  }

  remove(ctx, id) {
    if (this.db.articles.count({ categoryId: id })) throw new ValidationError({ id: 'existem artigos nesta seccao' });
    this.db.categories.remove(id);
    this.audit.record(ctx, 'categoria.remover', id, {}, 'aviso');
  }
}

module.exports = CategoryService;
