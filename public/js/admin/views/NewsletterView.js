(function () {
  const h = window.h;

  class NewsletterView extends window.BaseView {
    get title() { return 'Newsletter'; }

    async render(root) {
      const [d, subs] = await Promise.all([this.api.get('/api/admin/newsletter'), this.api.get('/api/admin/newsletter/subscritores')]);
      root.appendChild(h('div', { class: 'kpis' }, Object.entries(d.counts).map(([k, v]) => this.kpi('Subscritores ' + k, v))));
      root.appendChild(h('div', { class: 'bar' }, this.button('Preparar proxima edicao', async () => { const r = await this.api.post('/api/admin/newsletter/preparar'); window.toast.show(r.message || 'Edicao preparada'); this.refresh(); }), h('span', { class: 'hint', text: 'Dupla confirmacao de subscritores. Nada e enviado sem aprovacao. Sem SMTP configurado, as mensagens ficam em "sem_smtp".' })));
      root.appendChild(this.box('Edicoes', this.table([{ label: 'Assunto', render: (r) => r.subject || r.title || r.id }, { label: 'Estado', render: (r) => this.pill(r.status) }, { label: 'Criada', render: (r) => window.Dom.date(r.createdAt) },
        { label: '', render: (r) => h('div', { class: 'bar' }, this.button('Pre-visualizar', async () => { const p = await this.api.get('/api/admin/newsletter/' + r.id + '/pre-visualizar'); const f = h('iframe', { sandbox: '', style: undefined }); f.srcdoc = p.html; f.style.width = '100%'; f.style.height = '70vh'; f.style.border = '0'; this.app.modal.open('Pre-visualizacao', f); }, 'ghost'),
          ...['aprovar', 'enviar', 'cancelar'].map((a) => this.button(a, async () => { await this.api.post('/api/admin/newsletter/' + r.id + '/acao', { action: a }); this.refresh(); }, 'ghost')),
          this.button('Estatisticas', async () => { const s = await this.api.get('/api/admin/newsletter/' + r.id + '/estatisticas'); this.app.modal.open('Estatisticas', h('pre', { class: 'diff', text: JSON.stringify(s.stats, null, 2) })); }, 'ghost')) }], d.items)));
      root.appendChild(this.box('Subscritores', this.table([{ label: 'E-mail', key: 'email' }, { label: 'Estado', render: (r) => this.pill(r.status, r.status === 'ativo' ? 'ok' : 'wa') }, { label: 'Idioma', key: 'language' }, { label: 'Desde', render: (r) => window.Dom.date(r.createdAt) }], subs.items || [])));
    }
  }

  window.NewsletterView = NewsletterView;
})();
