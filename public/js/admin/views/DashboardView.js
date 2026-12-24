(function () {
  const h = window.h;

  class DashboardView extends window.BaseView {
    get title() { return 'Painel'; }

    async render(root) {
      const d = await this.api.get('/api/admin/painel');
      const a = d.articles;
      root.appendChild(h('div', { class: 'hero' }, h('div', {}, h('h2', { text: 'Painel de redacao' }), h('p', { text: 'Tudo o que aparece no portal e publicado por si. Nada sai sem a sua aprovacao.' }), h('div', { class: 'bar' }, h('a', { class: 'btn', href: '/cordenacao/artigos/novo', 'data-link': true }, 'Nova publicacao'), h('a', { class: 'btn ghost', href: '/cordenacao/backups', 'data-link': true }, 'Copias de seguranca'), h('a', { class: 'btn ghost', href: '/', target: '_blank', rel: 'noopener' }, 'Ver portal'))), h('img', { src: '/img/site/mapa-pontos.jpg', alt: '', width: 420, height: 200 })));
      root.appendChild(h('div', { class: 'kpis' }, this.kpi('Publicados', a.publicado || 0), this.kpi('Em revisao', a.revisao || 0), this.kpi('Rascunhos', a.rascunho || 0), this.kpi('Agendados', a.agendado || 0),
        d.subscribers ? this.kpi('Subscritores ativos', d.subscribers.ativo || 0) : null));
      const db = (await this.api.get('/api/admin/base-dados')).state;
      root.appendChild(h('p', { class: 'dbstate ' + (db.ok ? 'is-ok' : 'is-off') }, db.ok ? 'Base de dados ligada e a gravar (' + db.mode + ', ' + db.ms + ' ms). Copia em tempo real ativa.' : 'A base de dados nao esta a responder. Confirme a ligacao antes de publicar.'));
      if (d.analytics) {
        const chart = h('div', { class: 'chart' });
        chart.appendChild(window.Charts.line(d.analytics.series, [{ key: 'views', color: 'var(--ac)' }, { key: 'visitors', color: 'var(--in)' }]));
        root.appendChild(this.box('Ultimos 7 dias (visualizacoes e visitantes aproximados)', chart, h('p', { class: 'hint', text: d.analytics.notes.estimated })));
      }
      if (d.ia) {
        root.appendChild(h('div', { class: 'split' },
          this.box('OLHO 1.0', h('div', { class: 'kpis' }, ...Object.entries(d.ia).filter(([, v]) => typeof v !== 'object').slice(0, 8).map(([k, v]) => this.kpi(k.replace(/_/g, ' '), v)))),
          this.box('Fila de tarefas', h('div', { class: 'kpis' }, ...Object.entries(d.jobs || {}).map(([k, v]) => this.kpi(k, typeof v === 'object' ? JSON.stringify(v) : v))))));
      }
    }
  }

  window.DashboardView = DashboardView;
})();
