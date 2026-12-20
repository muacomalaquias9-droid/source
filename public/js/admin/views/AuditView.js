(function () {
  const h = window.h;

  class AuditView extends window.BaseView {
    get title() { return 'Auditoria'; }

    async render(root) {
      const d = await this.api.get('/api/admin/auditoria?limit=200');
      root.appendChild(this.box('', this.table([{ label: 'Quando', render: (r) => window.Dom.date(r.createdAt) }, { label: 'Nivel', render: (r) => this.pill(r.level, r.level === 'critico' ? 'er' : r.level === 'aviso' ? 'wa' : '') }, { label: 'Acao', key: 'action' }, { label: 'Alvo', key: 'target' }, { label: 'Utilizador', render: (r) => r.userName || r.userId || '' }, { label: 'IP (hash)', render: (r) => h('span', { class: 'mono', text: String(r.ipHash || '').slice(0, 10) }) }], d.items)));
    }
  }

  window.AuditView = AuditView;
})();
