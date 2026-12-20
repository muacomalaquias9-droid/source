(function () {
  const h = window.h;

  class CommentsView extends window.BaseView {
    get title() { return 'Comentarios'; }

    async render(root) {
      const d = await this.api.get('/api/admin/comentarios');
      root.appendChild(this.box('Por moderar', this.table([{ label: 'Autor', render: (r) => r.author.name }, { label: 'Comentario', key: 'text' }, { label: 'Quando', render: (r) => window.Dom.date(r.createdAt) },
        { label: '', render: (r) => h('div', { class: 'bar' }, this.button('Aprovar', async () => { await this.api.post('/api/admin/comentarios/' + r.id, { status: 'aprovado' }); this.refresh(); }), this.button('Rejeitar', async () => { await this.api.post('/api/admin/comentarios/' + r.id, { status: 'rejeitado' }); this.refresh(); }, 'ghost')) }], d.items)));
    }
  }

  window.CommentsView = CommentsView;
})();
