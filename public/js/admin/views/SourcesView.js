(function () {
  const h = window.h;
  const spec = [{ name: 'name', label: 'Nome' }, { name: 'url', label: 'Site (https://)' }, { name: 'feedUrl', label: 'URL do feed RSS/Atom (https://)' }, { name: 'country', label: 'Pais' }, { name: 'language', label: 'Idioma', default: 'pt' }, { name: 'category', label: 'Seccao sugerida' },
    { name: 'type', label: 'Tipo', type: 'select', options: ['rss', 'atom', 'site'].map((x) => [x, x]) }, { name: 'reliability', label: 'Fiabilidade', type: 'select', options: ['alta', 'media', 'baixa', 'desconhecida'].map((x) => [x, x]) }, { name: 'intervalMinutes', label: 'Intervalo (min)', type: 'number', default: 60 }, { name: 'authorization', label: 'Cabecalho Authorization (opcional, guardado cifrado)' }, { name: 'active', label: 'Ativa', type: 'checkbox' }];

  class SourcesView extends window.BaseView {
    get title() { return 'Fontes'; }

    async render(root) {
      const d = await this.api.get('/api/admin/fontes');
      root.appendChild(h('div', { class: 'bar' }, this.button('Nova fonte', () => this.dialog('Nova fonte', spec, { active: false }, (v) => this.api.post('/api/admin/fontes', v))), h('span', { class: 'hint', text: 'Nenhuma fonte e inventada: confirme cada URL com "Testar" antes de ativar.' })));
      root.appendChild(this.box('', this.table([
        { label: 'Fonte', render: (r) => h('div', {}, h('b', { text: r.name }), h('br'), h('small', { class: 'hint', text: r.feedUrl || r.url })) },
        { label: 'Estado', render: (r) => this.pill(r.effectiveStatus, r.effectiveStatus === 'ativa' ? 'ok' : r.effectiveStatus === 'com_falha' ? 'er' : 'wa') },
        { label: 'Ultima sync', render: (r) => window.Dom.date(r.lastSyncAt) }, { label: 'Itens', render: (r) => r.totalCollected + ' (' + r.lastItemCount + ' ultimo)' }, { label: 'Erro', render: (r) => r.lastError || '' },
        { label: '', render: (r) => h('div', { class: 'bar' }, this.button('Testar', async () => { const x = await this.api.post('/api/admin/fontes/' + r.id + '/testar'); window.toast.show(JSON.stringify(x.result).slice(0, 160)); this.refresh(); }, 'ghost'), this.button('Sincronizar', async () => { await this.api.post('/api/admin/fontes/' + r.id + '/sincronizar'); window.toast.ok('Em fila'); }, 'ghost'),
          this.button(r.enabled ? 'Desativar' : 'Ativar', async () => { await this.api.put('/api/admin/fontes/' + r.id, { active: !r.enabled }); this.refresh(); }, 'ghost'), this.button('Editar', () => this.dialog('Editar fonte', spec, { ...r, active: r.enabled }, (v) => this.api.put('/api/admin/fontes/' + r.id, v)), 'ghost'),
          this.button('Remover', async () => { if (await this.app.modal.confirm('Remover fonte?')) { await this.api.del('/api/admin/fontes/' + r.id); this.refresh(); } }, 'ghost')) }
      ], d.items)));
    }
  }

  window.SourcesView = SourcesView;
})();
