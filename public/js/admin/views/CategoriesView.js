(function () {
  const h = window.h;
  const spec = [{ name: 'name', label: 'Nome' }, { name: 'description', label: 'Descricao', type: 'textarea', rows: 3 }, { name: 'color', label: 'Cor (#rrggbb)', default: '#f2a93b' }, { name: 'icon', label: 'Icone', default: 'olho' }, { name: 'order', label: 'Ordem', type: 'number', default: 10 }, { name: 'active', label: 'Ativa', type: 'checkbox', default: true }];

  class CategoriesView extends window.BaseView {
    get title() { return 'Seccoes'; }

    async render(root) {
      const d = await this.api.get('/api/admin/categorias');
      root.appendChild(h('div', { class: 'bar' }, this.button('Nova seccao', () => this.dialog('Nova seccao', spec, {}, (v) => this.api.post('/api/admin/categorias', v)))));
      root.appendChild(this.box('', this.table([{ label: 'Nome', key: 'name' }, { label: 'URL', render: (r) => h('span', { class: 'mono', text: r.url }) }, { label: 'Ativa', render: (r) => this.pill(r.active ? 'sim' : 'nao', r.active ? 'ok' : 'er') },
        { label: '', render: (r) => h('div', { class: 'bar' }, this.button('Editar', () => this.dialog('Editar', spec, r, (v) => this.api.put('/api/admin/categorias/' + r.id, v)), 'ghost'), this.button('Remover', async () => { if (await this.app.modal.confirm('Remover seccao?')) { await this.api.del('/api/admin/categorias/' + r.id); this.refresh(); } }, 'ghost')) }], d.items)));
    }
  }

  window.CategoriesView = CategoriesView;
})();
