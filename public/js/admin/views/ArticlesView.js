(function () {
  const h = window.h;
  const STATUS = { rascunho: 'in', revisao: 'wa', aprovado: 'ok', agendado: 'wa', publicado: 'ok', rejeitado: 'er', arquivado: '' };

  class ArticlesView extends window.BaseView {
    get title() { return 'Redacao'; }

    async render(root) {
      this.q = this.q || { page: 1, status: '', q: '' };
      const qs = new URLSearchParams(Object.entries(this.q).filter(([, v]) => v)).toString();
      const [list, counts] = await Promise.all([this.api.get('/api/admin/artigos?' + qs), this.api.get('/api/admin/painel')]);
      const status = h('select', { onchange: (e) => { this.q.status = e.target.value; this.q.page = 1; this.refresh(); } }, h('option', { value: '' }, 'Todos os estados'), Object.keys(counts.articles).map((s) => h('option', { value: s, selected: this.q.status === s }, s + ' (' + counts.articles[s] + ')')));
      const search = h('input', { type: 'search', placeholder: 'Pesquisar titulo', value: this.q.q, onkeydown: (e) => { if (e.key === 'Enter') { this.q.q = e.target.value; this.q.page = 1; this.refresh(); } } });
      root.appendChild(h('div', { class: 'bar' }, status, search, h('a', { class: 'btn', href: '/cordenacao/artigos/novo', 'data-link': true }, 'Novo artigo')));
      root.appendChild(this.box('', this.table([
        { label: 'Titulo', render: (r) => h('a', { href: '/cordenacao/artigos/' + r.id, 'data-link': true, text: r.title }) },
        { label: 'Estado', render: (r) => this.pill(r.status, STATUS[r.status]) },
        { label: 'Origem', render: (r) => r.origin === 'ia' ? this.pill('IA (rascunho)', 'in') : 'Humana' },
        { label: 'Seccao', key: 'category' }, { label: 'Autor', key: 'author' }, { label: 'Vistas', key: 'views' },
        { label: 'Atualizado', render: (r) => window.Dom.date(r.updatedAt) },
        { label: '', render: (r) => h('span', { class: 'bar' }, r.status === 'publicado' ? h('a', { href: r.url, target: '_blank', rel: 'noopener', text: 'Ver' }) : null, h('button', { class: 'linklike linklike--danger', type: 'button', onclick: async () => { if (!confirm('Eliminar "' + r.title + '" de forma definitiva?')) return; try { await this.api.del('/api/admin/artigos/' + r.id); window.toast.ok('Publicacao eliminada'); this.refresh(); } catch (e) { window.toast.err ? window.toast.err(e.message) : alert(e.message); } } }, 'Eliminar')) }
      ], list.items)));
      const p = this.pager(list.page, list.pages, (n) => { this.q.page = n; this.refresh(); });
      if (p) root.appendChild(p);
    }
  }

  window.ArticlesView = ArticlesView;
})();
