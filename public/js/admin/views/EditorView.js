(function () {
  const h = window.h;
  const ACTIONS = { rascunho: ['submeter'], revisao: ['aprovar', 'rejeitar', 'voltar'], aprovado: ['publicar', 'agendar', 'voltar'], agendado: ['publicar', 'voltar'], publicado: ['arquivar'], rejeitado: ['voltar'], arquivado: ['restaurar'] };

  class EditorView extends window.BaseView {
    get title() { return 'Artigo'; }

    async render(root) {
      const id = this.params[0];
      const isNew = id === 'novo';
      const [cats, art] = await Promise.all([this.api.get('/api/admin/categorias').catch(() => this.api.get('/api/admin/painel').then(() => ({ items: [] }))), isNew ? Promise.resolve({ item: { title: '', subtitle: '', summary: '', bodyText: '', tags: [], kind: 'noticia', scope: 'internacional', language: 'pt', verification: 'nao_verificado', sources: [], status: 'rascunho', allowComments: true } }) : this.api.get('/api/admin/artigos/' + id)]);
      const a = art.item;
      this.a = a;
      const spec = [
        { name: 'title', label: 'Titulo', max: 180 }, { name: 'subtitle', label: 'Subtitulo', max: 260 }, { name: 'summary', label: 'Resumo', type: 'textarea', rows: 3 },
        { name: 'bodyText', label: 'Corpo (## titulo, > citacao, - lista, linha em branco separa paragrafos)', type: 'textarea', rows: 18 },
        { name: 'categoryId', label: 'Seccao', type: 'select', options: cats.items.map((c) => [c.id, c.name]) },
        { name: 'kind', label: 'Tipo', type: 'select', options: ['noticia', 'reportagem', 'entrevista', 'analise', 'opiniao', 'especializado', 'investigacao', 'pesquisa', 'explicador', 'video'].map((k) => [k, k]) },
        { name: 'scope', label: 'Ambito', type: 'select', options: ['angola', 'africa', 'internacional'].map((k) => [k, k]) },
        { name: 'verification', label: 'Verificacao', type: 'select', options: ['confirmado', 'alegacao', 'nao_verificado', 'analise', 'opiniao'].map((k) => [k, k]) },
        { name: 'videoUrl', label: 'Video (link https do YouTube, Vimeo ou ficheiro .mp4/.webm)', max: 300 }, { name: 'tags', label: 'Etiquetas (separadas por virgula)' }, { name: 'coverMediaId', label: 'ID da imagem (biblioteca media)' }, { name: 'coverAlt', label: 'Texto alternativo da capa' },
        { name: 'sourcesText', label: 'Fontes (uma por linha: Nome | https://url)', type: 'textarea', rows: 4 },
        { name: 'seoTitle', label: 'Titulo SEO', max: 70 }, { name: 'seoDescription', label: 'Descricao SEO', max: 170 },
        { name: 'featured', label: 'Destaque', type: 'checkbox' }, { name: 'breaking', label: 'Ultima hora', type: 'checkbox' }
      ];
      const values = { ...a, tags: (a.tags || []).join(', '), sourcesText: (a.sources || []).map((s) => s.name + ' | ' + s.url).join('\n'), categoryId: a.categoryId || (cats.items[0] || {}).id };
      const f = this.formFields(spec, values);
      const err = h('p', { class: 'form-error', hidden: true });
      const save = async () => {
        const d = f.read();
        d.sources = d.sourcesText.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0] && p[1]).map((p) => ({ name: p[0], url: p[1] }));
        delete d.sourcesText;
        err.hidden = true;
        try {
          const res = isNew ? await this.api.post('/api/admin/artigos', d) : await this.api.put('/api/admin/artigos/' + a.id, d);
          window.toast.ok('Guardado');
          if (isNew) this.app.go('/admin/artigos/' + res.item.id); else this.refresh();
        } catch (e) { err.textContent = e.fields ? Object.entries(e.fields).map(([k, m]) => k + ': ' + m).join(' | ') : e.message; err.hidden = false; }
      };
      const side = h('div', { class: 'blocks' });
      side.appendChild(this.box('Estado', this.pill(a.status || 'rascunho'), a.reviewNote ? h('p', { class: 'hint', text: a.reviewNote }) : null));
      if (!isNew) {
        const acts = h('div', { class: 'bar' });
        (ACTIONS[a.status] || []).forEach((act) => acts.appendChild(this.button(act, async () => {
          const body = { action: act };
          if (act === 'agendar') { const when = prompt('Data e hora (AAAA-MM-DD HH:MM)'); if (!when) return; body.scheduledAt = new Date(when.replace(' ', 'T')).toISOString(); }
          if (act === 'rejeitar') { body.note = prompt('Motivo da rejeicao') || ''; }
          await this.api.post('/api/admin/artigos/' + a.id + '/acao', body);
          this.refresh();
        }, act === 'publicar' ? '' : 'ghost')));
        acts.appendChild(this.button('remover', async () => {
          if (!confirm('Remover esta publicacao de forma definitiva?')) return;
          await this.api.del('/api/admin/artigos/' + a.id);
          window.toast.ok('Publicacao removida');
          this.app.go('/admin/artigos');
        }, 'ghost'));
        side.appendChild(this.box('Fluxo editorial', acts, h('p', { class: 'hint', text: 'Nada e publicado sem aprovacao humana.' })));
        const hist = await this.api.get('/api/admin/artigos/' + a.id + '/historico');
        side.appendChild(this.box('Historico', h('ul', { class: 'timeline' }, hist.items.map((r) => h('li', {}, h('b', { text: 'v' + r.version + ' ' + r.action }), ' \u00b7 ' + r.author + ' \u00b7 ' + window.Dom.date(r.createdAt), r.version > 1 ? h('button', { class: 'linklike', type: 'button', onclick: () => this.showDiff(a.id, r.version - 1, r.version) }, ' ver diferencas') : null)))));
      }
      root.appendChild(h('div', { class: 'editor' }, this.box('', ...f.nodes, err, h('button', { class: 'btn', type: 'button', onclick: save }, 'Guardar')), side));
    }

    async showDiff(id, from, to) {
      const d = await this.api.get('/api/admin/artigos/' + id + '/diff?de=' + from + '&para=' + to);
      const box = h('div', { class: 'diff' });
      (d.diff || []).forEach((l) => box.appendChild(h('div', { class: l.type === '+' ? 'add' : l.type === '-' ? 'del' : '', text: (l.type || ' ') + ' ' + l.text })));
      this.app.modal.open('Diferencas v' + from + ' > v' + to, box);
    }
  }

  window.EditorView = EditorView;
})();
