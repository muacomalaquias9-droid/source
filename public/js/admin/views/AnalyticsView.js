(function () {
  const h = window.h;

  class AnalyticsView extends window.BaseView {
    get title() { return 'Analytics'; }

    async render(root) {
      const days = this.days || 7;
      const { data } = await this.api.get('/api/admin/analytics?dias=' + days);
      root.appendChild(h('div', { class: 'bar' }, [7, 30, 90].map((n) => this.button(n + ' dias', () => { this.days = n; this.refresh(); }, n === days ? '' : 'ghost'))));
      const t = data.totals;
      root.appendChild(h('div', { class: 'kpis' }, this.kpi('Visualizacoes (verificadas)', t.views), this.kpi('Visitantes (estimados)', t.visitorsApprox), this.kpi('Pesquisas', t.searches), this.kpi('Leitura media (s)', t.avgReadSeconds), this.kpi('Aberturas de newsletter', data.newsletter.opens), this.kpi('Cliques de newsletter', data.newsletter.clicks)));
      const chart = h('div', { class: 'chart' });
      chart.appendChild(window.Charts.line(data.series, [{ key: 'views', color: 'var(--ac)' }, { key: 'visitors', color: 'var(--in)' }]));
      root.appendChild(this.box('Evolucao', chart, h('p', { class: 'hint', text: data.notes.verified + ' ' + data.notes.estimated })));
      root.appendChild(h('div', { class: 'split' }, this.box('Origem do trafego', window.Charts.bars(data.sources)), this.box('Referenciadores', window.Charts.bars(data.referrers)), this.box('Dispositivos', window.Charts.bars(data.devices)), this.box('Idiomas', window.Charts.bars(data.languages)), this.box('Seccoes', window.Charts.bars(data.categories.map((c) => ({ name: c.slug, count: c.count })))), this.box('Pesquisas internas', window.Charts.bars(data.searches))));
      root.appendChild(this.box('Mais lidos', this.table([{ label: 'Artigo', render: (r) => h('a', { href: r.url, target: '_blank', rel: 'noopener', text: r.title }) }, { label: 'Vistas', key: 'views' }], data.mostRead)));
    }
  }

  window.AnalyticsView = AnalyticsView;
})();
