(function () {
  const h = window.h;

  class BackupsView extends window.BaseView {
    get title() { return 'Copias de seguranca'; }

    async render(root) {
      const d = await this.api.get('/api/admin/backups');
      root.appendChild(h('div', { class: 'kpis' }, this.kpi('Ultima copia valida', d.lastOk ? window.Dom.date(d.lastOk) : 'nunca'), this.kpi('Estado', d.lastStatus), this.kpi('Verificada', d.tested ? 'sim' : 'nao'), this.kpi('Retencao (dias)', d.retentionDays)));
      root.appendChild(h('div', { class: 'bar' }, this.button('Criar copia agora', async () => { await this.api.post('/api/admin/backups'); window.toast.ok('Pedido enviado ao worker'); setTimeout(() => this.refresh(), 2500); }), h('span', { class: 'hint', text: 'Uma copia so conta como valida depois de a verificacao de integridade passar.' })));
      root.appendChild(this.box('Historico', this.table([{ label: 'Inicio', render: (r) => window.Dom.date(r.startedAt) }, { label: 'Origem', key: 'origin' }, { label: 'Estado', render: (r) => this.pill(r.status, r.status === 'ok' ? 'ok' : 'er') }, { label: 'Verificada', render: (r) => r.verified ? 'sim' : 'nao' }, { label: 'Copia', render: (r) => h('span', { class: 'mono', text: r.id }) }], d.history)));
    }
  }

  window.BackupsView = BackupsView;
})();
