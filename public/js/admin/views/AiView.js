(function () {
  const h = window.h;
  const TABS = [['visao', 'Visao geral'], ['rascunhos', 'Rascunhos'], ['topicos', 'Topicos'], ['tendencias', 'Tendencias'], ['itens', 'Itens recolhidos'], ['tarefas', 'Tarefas'], ['conhecimento', 'Conhecimento'], ['semresposta', 'Sem resposta']];

  class AiView extends window.BaseView {
    get title() { return 'O OLHO IA'; }

    async render(root) {
      this.tab = this.tab || 'visao';
      root.appendChild(h('div', { class: 'tabs' }, TABS.map(([k, l]) => h('button', { class: 'tab' + (this.tab === k ? ' is-on' : ''), type: 'button', onclick: () => { this.tab = k; this.refresh(); } }, l))));
      await this[this.tab](root);
    }

    async visao(root) {
      const d = await this.api.get('/api/admin/ia');
      root.appendChild(h('div', { class: 'kpis' }, Object.entries(d.stats).filter(([, v]) => typeof v !== 'object').map(([k, v]) => this.kpi(k, v))));
      root.appendChild(this.box('Monitorizacao', h('p', { text: d.monitoring ? 'Ligada: as fontes ativas sao recolhidas pelo worker conforme o intervalo.' : 'Pausada: nenhuma fonte e recolhida automaticamente.' }),
        h('div', { class: 'bar' }, this.button(d.monitoring ? 'Pausar' : 'Ligar', async () => { await this.api.put('/api/admin/ia/monitorizacao', { ativo: !d.monitoring }); this.refresh(); }), this.button('Sincronizar agora', async () => { const r = await this.api.post('/api/admin/ia/sincronizar'); window.toast.ok(r.jobs + ' fontes em fila'); }, 'ghost'), this.button('Reindexar', async () => { await this.api.post('/api/admin/ia/reindexar'); window.toast.ok('Indice reconstruido'); this.refresh(); }, 'ghost')),
        h('p', { class: 'hint', text: 'Motor proprio (PLN local: BM25, embeddings por hashing, Naive Bayes). Nao e um modelo de linguagem generativo e nao publica nada sozinho.' })));
    }

    async rascunhos(root) {
      const d = await this.api.get('/api/admin/ia/rascunhos');
      root.appendChild(this.box('', this.table([
        { label: 'Titulo', render: (r) => h('button', { class: 'linklike', type: 'button', onclick: () => this.app.modal.open(r.content.headline, h('pre', { class: 'diff', text: JSON.stringify(r.content, null, 2) })) }, r.content.headline) },
        { label: 'Estado', render: (r) => this.pill(r.status) }, { label: 'Topico', key: 'topic' }, { label: 'Criado', render: (r) => window.Dom.date(r.createdAt) },
        { label: '', render: (r) => r.status === 'convertido' ? '' : h('div', { class: 'bar' }, this.button('Converter em artigo', async () => { const x = await this.api.post('/api/admin/ia/rascunhos/' + r.id + '/converter'); this.app.go('/admin/artigos/' + x.id); }), this.button('Rejeitar', async () => { await this.api.post('/api/admin/ia/rascunhos/' + r.id + '/rejeitar', {}); this.refresh(); }, 'ghost')) }
      ], d.items)));
    }

    async topicos(root) {
      const d = await this.api.get('/api/admin/ia/topicos');
      root.appendChild(this.box('', this.table([
        { label: 'Topico', key: 'title' }, { label: 'Prioridade', render: (r) => String(Math.round(r.priority)) }, { label: 'Fontes', key: 'sourceCount' }, { label: 'Estado', render: (r) => this.pill(r.status) },
        { label: '', render: (r) => h('div', { class: 'bar' }, this.button('Gerar rascunho', async () => { await this.api.post('/api/admin/ia/topicos/' + r.id + '/rascunho'); window.toast.ok('Em fila'); }), this.button('Ignorar', async () => { await this.api.post('/api/admin/ia/topicos/' + r.id + '/ignorar'); this.refresh(); }, 'ghost')) }
      ], d.items)));
    }

    async tendencias(root) {
      const d = await this.api.get('/api/admin/ia/tendencias');
      root.appendChild(this.box('Tendencias', h('p', { class: 'hint', text: d.note }), this.table([{ label: 'Termo', render: (r) => r.term || r.title || r.name || '' }, { label: 'Itens', render: (r) => String(r.count || r.items || r.score || '') }], d.items)));
    }

    async itens(root) {
      const d = await this.api.get('/api/admin/ia/itens');
      root.appendChild(this.box('', this.table([{ label: 'Titulo', render: (r) => h('a', { href: r.url, target: '_blank', rel: 'noopener nofollow', text: r.title }) }, { label: 'Seccao', key: 'category' }, { label: 'Prioridade', render: (r) => String(Math.round(r.priority || 0)) }, { label: 'Duplicado', render: (r) => r.duplicateOf ? this.pill('sim', 'wa') : '' }], d.items)));
    }

    async tarefas(root) {
      const d = await this.api.get('/api/admin/ia/tarefas');
      root.appendChild(h('div', { class: 'bar' }, this.button('Repetir todas as falhadas', async () => { await this.api.post('/api/admin/ia/tarefas/repetir-todas'); this.refresh(); }, 'ghost')));
      root.appendChild(this.box('', this.table([{ label: 'Tipo', key: 'type' }, { label: 'Estado', render: (r) => this.pill(r.status, r.status === 'concluido' ? 'ok' : r.status === 'morto' || r.status === 'falhado' ? 'er' : 'wa') }, { label: 'Tentativas', key: 'attempts' }, { label: 'Erro', render: (r) => r.lastError || '' }, { label: 'Quando', render: (r) => window.Dom.date(r.updatedAt) },
        { label: '', render: (r) => ['falhado', 'morto'].includes(r.status) ? this.button('Repetir', async () => { await this.api.post('/api/admin/ia/tarefas/' + r.id + '/repetir'); this.refresh(); }, 'ghost') : '' }], d.items || [])));
    }

    async conhecimento(root) {
      const d = await this.api.get('/api/admin/ia/conhecimento');
      const spec = [{ name: 'title', label: 'Pergunta ou titulo' }, { name: 'answer', label: 'Resposta', type: 'textarea', rows: 6 }, { name: 'keywords', label: 'Palavras-chave (separadas por virgula)' }, { name: 'language', label: 'Idioma', default: 'pt' }];
      const ta = h('textarea', { rows: 5, placeholder: 'Importar em massa, uma por linha: pergunta | resposta' });
      root.appendChild(this.box('Treinar o OLHO 1.0 em massa', ta, this.button('Importar', async () => {
        const items = ta.value.split('\n').map((l) => l.split('|')).filter((p) => p.length >= 2 && p[0].trim() && p.slice(1).join('|').trim()).map((p) => ({ title: p[0].trim(), answer: p.slice(1).join('|').trim() }));
        const r = await this.api.post('/api/admin/ia/conhecimento/importar', { items });
        window.toast.ok(r.imported + ' entradas aprendidas');
        this.refresh();
      })));
      root.appendChild(h('div', { class: 'bar' }, this.button('Nova entrada', () => this.dialog('Nova entrada', spec, {}, (v) => this.api.post('/api/admin/ia/conhecimento', v)))));
      root.appendChild(this.box('', this.table([{ label: 'Titulo', key: 'title' }, { label: 'Idioma', key: 'language' }, { label: 'Usos', key: 'hits' },
        { label: '', render: (r) => h('div', { class: 'bar' }, this.button('Editar', () => this.dialog('Editar', spec, { ...r, keywords: (r.keywords || []).join(', ') }, (v) => this.api.put('/api/admin/ia/conhecimento/' + r.id, v)), 'ghost'), this.button('Remover', async () => { if (await this.app.modal.confirm('Remover entrada?')) { await this.api.del('/api/admin/ia/conhecimento/' + r.id); this.refresh(); } }, 'ghost')) }], d.items)));
    }

    async semresposta(root) {
      const d = await this.api.get('/api/admin/ia/sem-resposta');
      root.appendChild(this.box('Perguntas que a IA nao soube responder', h('p', { class: 'hint', text: 'Use estas perguntas para alargar a base de conhecimento.' }), this.table([{ label: 'Pergunta', key: 'question' }, { label: 'Quando', render: (r) => window.Dom.date(r.at) }], d.items)));
    }
  }

  window.AiView = AiView;
})();
