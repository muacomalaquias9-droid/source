(function () {
  const h = window.h;

  class BackupsView extends window.BaseView {
    get title() { return 'Copias de seguranca'; }

    async render(root) {
      const d = await this.api.get('/api/admin/backups');
      root.appendChild(h('div', { class: 'kpis' }, this.kpi('Ultima copia valida', d.lastOk ? window.Dom.date(d.lastOk) : 'nunca'), this.kpi('Estado', d.lastStatus), this.kpi('Verificada', d.tested ? 'sim' : 'nao'), this.kpi('Retencao', d.retentionLabel || (d.retentionDays + ' dias'))));
      const file = h('input', { type: 'file', accept: '.bak', hidden: true, onchange: (e) => this.importar(e.target.files[0]) });
      root.appendChild(h('div', { class: 'bar' },
        this.button('Criar copia agora', async () => { try { await this.api.post('/api/admin/backups'); window.toast.ok(d.remote ? 'Copia criada e verificada' : 'Pedido enviado ao worker'); } catch (e) { window.toast.error(e.message); } setTimeout(() => this.refresh(), d.remote ? 0 : 2500); }),
        d.remote ? this.button('Importar copia (.bak)', () => file.click(), 'ghost') : null, file,
        h('span', { class: 'hint', text: 'Uma copia so conta como valida depois de a verificacao de integridade passar. Copias diarias automaticas.' })));
      root.appendChild(this.box('Historico', this.table([
        { label: 'Inicio', render: (r) => window.Dom.date(r.startedAt) }, { label: 'Origem', key: 'origin' },
        { label: 'Estado', render: (r) => this.pill(r.status, r.status === 'ok' ? 'ok' : 'er') }, { label: 'Verificada', render: (r) => r.verified ? 'sim' : 'nao' },
        { label: 'Copia', render: (r) => h('span', { class: 'mono', text: r.id }) },
        { label: '', render: (r) => (d.remote && r.status === 'ok') ? h('span', { class: 'bar' },
          h('a', { href: '/api/admin/backups/' + encodeURIComponent(r.id) + '/ficheiro', text: 'Descarregar' }),
          h('button', { class: 'linklike', type: 'button', onclick: () => this.restaurar(r) }, 'Restaurar'),
          h('button', { class: 'linklike', type: 'button', onclick: () => this.apagar(r) }, 'Apagar')) : '' }
      ], d.history)));
    }

    async restaurar(r) {
      const t = prompt('Restaurar substitui todo o conteudo atual (e criada antes uma copia de seguranca). Escreva RESTAURAR para confirmar.');
      if (t !== 'RESTAURAR') return;
      try { await this.api.post('/api/admin/backups/' + encodeURIComponent(r.id) + '/restaurar', { confirmar: 'RESTAURAR' }); window.toast.ok('Restaurado'); this.refresh(); } catch (e) { window.toast.error(e.message); }
    }

    async apagar(r) {
      if (!confirm('Apagar esta copia?')) return;
      try { await this.api.del('/api/admin/backups/' + encodeURIComponent(r.id)); this.refresh(); } catch (e) { window.toast.error(e.message); }
    }

    async importar(f) {
      if (!f) return;
      try { await this.api.upload('/api/admin/backups/importar', f, f.name); window.toast.ok('Copia importada'); this.refresh(); } catch (e) { window.toast.error(e.message); }
    }
  }

  window.BackupsView = BackupsView;
})();
