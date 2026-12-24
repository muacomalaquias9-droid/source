(function () {
  const h = window.h;
  const ACTIONS = { rascunho: ['publicar', 'submeter'], revisao: ['publicar', 'aprovar', 'rejeitar', 'voltar'], aprovado: ['publicar', 'agendar', 'voltar'], agendado: ['publicar', 'voltar'], publicado: ['arquivar'], rejeitado: ['voltar'], arquivado: ['restaurar'] };

  class EditorView extends window.BaseView {
    get title() { return 'Artigo'; }

    async render(root) {
      const id = this.params[0];
      const isNew = id === 'novo';
      const cats = await this.api.get('/api/admin/categorias').catch(() => ({ items: [] }));
      const art = isNew ? { item: { title: '', subtitle: '', summary: '', body: [], media: {}, tags: [], kind: 'noticia', scope: 'angola', language: 'pt', verification: 'confirmado', sources: [], status: 'rascunho', journal: 'classico', frame: 'simples' } } : await this.api.get('/api/admin/artigos/' + id);
      const a = art.item;
      this.a = a;
      this.cover = a.coverMediaId || '';
      this.media = { ...(a.media || {}) };
      const err = h('p', { class: 'form-error', hidden: true });
      const head = this.formFields([{ name: 'title', label: 'T\u00edtulo da not\u00edcia', max: 180 }, { name: 'subtitle', label: 'Subt\u00edtulo', max: 260 }, { name: 'summary', label: 'Resumo (aparece no feed)', type: 'textarea', rows: 3, max: 600 }], a);
      const pub = this.formFields([
        { name: 'categoryId', label: 'Sec\u00e7\u00e3o', type: 'select', options: cats.items.map((c) => [c.id, c.name]) },
        { name: 'kind', label: 'Tipo', type: 'select', options: ['noticia', 'reportagem', 'entrevista', 'analise', 'opiniao', 'especializado', 'investigacao', 'pesquisa', 'explicador', 'video'].map((k) => [k, k]) },
        { name: 'scope', label: '\u00c2mbito', type: 'select', options: ['angola', 'africa', 'internacional'].map((k) => [k, k]) },
        { name: 'verification', label: 'Verifica\u00e7\u00e3o', type: 'select', options: ['confirmado', 'alegacao', 'nao_verificado', 'analise', 'opiniao'].map((k) => [k, k]) },
        { name: 'featured', label: 'Em destaque', type: 'checkbox' }, { name: 'breaking', label: '\u00daltima hora', type: 'checkbox' }
      ], { ...a, categoryId: a.categoryId || (cats.items[0] || {}).id });
      const extra = this.formFields([
        { name: 'videoUrl', label: 'V\u00eddeo (link https do YouTube, Vimeo ou .mp4/.webm)', max: 300 }, { name: 'tags', label: 'Etiquetas (separadas por v\u00edrgula)' },
        { name: 'coverAlt', label: 'Texto alternativo da capa' }, { name: 'sourcesText', label: 'Fontes (uma por linha: Nome | https://url)', type: 'textarea', rows: 3 },
        { name: 'seoTitle', label: 'T\u00edtulo SEO', max: 70 }, { name: 'seoDescription', label: 'Descri\u00e7\u00e3o SEO', max: 170 }
      ], { ...a, tags: (a.tags || []).join(', '), sourcesText: (a.sources || []).map((x) => x.name + ' | ' + x.url).join('\n') });
      this.style = { journal: a.journal || 'classico', frame: a.frame || 'simples' };
      this.editor = new window.BlockEditor(a.body, this.media, {
        onChange: () => { this.dirty = true; },
        upload: (f) => this.upload(f),
        slotsLeft: () => 5 - this.imageIds().length,
        setCover: (mid) => { this.cover = mid; this.drawCover(); window.toast.ok('Capa definida'); }
      });
      this.coverBox = h('div', { class: 'cover' });
      this.coverFile = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true, onchange: async (e) => { const f = e.target.files[0]; if (!f) return; if (!this.cover && this.imageIds().length >= 5) { window.toast.error('Maximo de 5 imagens por noticia atingido'); return; } try { const up = await this.upload(f); this.media[up.id] = '/media/' + up.storedName; this.cover = up.id; this.drawCover(); } catch (x) { window.toast.error(x.message); } } });
      this.drawCover();

      this.payload = () => {
        const sources = extra.read().sourcesText.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p[0] && p[1]).map((p) => ({ name: p[0], url: p[1] }));
        const e = extra.read();
        return { ...head.read(), ...pub.read(), videoUrl: e.videoUrl, tags: e.tags, coverAlt: e.coverAlt, seoTitle: e.seoTitle, seoDescription: e.seoDescription, sources, blocks: this.editor.value(), coverMediaId: this.cover || this.editor.images()[0] || '', journal: this.style.journal, frame: this.style.frame };
      };
      const save = async () => {
        err.hidden = true;
        try {
          const d = this.payload();
          const res = isNew ? await this.api.post('/api/admin/artigos', d) : await this.api.put('/api/admin/artigos/' + a.id, d);
          this.dirty = false;
          window.toast.ok('Guardado');
          if (isNew) this.app.go('/cordenacao/artigos/' + res.item.id); else this.refresh();
        } catch (e) { err.textContent = e.fields ? Object.entries(e.fields).map(([k, m]) => k + ': ' + m).join(' | ') : e.message; err.hidden = false; err.scrollIntoView({ block: 'center' }); }
      };

      const pane = { write: h('div', { class: 'pane' }, this.editor.el), view: h('div', { class: 'pane', hidden: true }) };
      const frame = h('iframe', { class: 'prev__f', title: 'Pr\u00e9-visualiza\u00e7\u00e3o', sandbox: 'allow-same-origin' });
      this.mode = 'article';
      const sizes = h('div', { class: 'seg' });
      const drawPrev = async () => {
        try {
          const r = await this.api.post('/api/admin/artigos/previa', this.payload());
          frame.srcdoc = this.mode === 'feed' ? r.feed : r.article;
        } catch (e) { window.toast.error(e.message); }
      };
      [['feed', 'Feed'], ['article', 'Artigo'], ['mobile', 'Telem\u00f3vel']].forEach(([k, l]) => {
        const b = h('button', { type: 'button', class: 'seg__b' + (k === 'article' ? ' is-on' : ''), onclick: () => { this.mode = k; sizes.querySelectorAll('.seg__b').forEach((x) => x.classList.remove('is-on')); b.classList.add('is-on'); frame.className = 'prev__f' + (k === 'mobile' ? ' prev__f--m' : ''); if (k === 'mobile') { this.mode = 'article'; } drawPrev(); } }, l);
        sizes.appendChild(b);
      });
      pane.view.append(sizes, h('div', { class: 'prev' }, frame));
      const tabs = h('div', { class: 'tabs' });
      [['write', 'Escrever'], ['view', 'Pr\u00e9-visualizar']].forEach(([k, l]) => {
        const b = h('button', { type: 'button', class: 'tabs__b' + (k === 'write' ? ' is-on' : ''), onclick: () => { tabs.querySelectorAll('.tabs__b').forEach((x) => x.classList.remove('is-on')); b.classList.add('is-on'); pane.write.hidden = k !== 'write'; pane.view.hidden = k !== 'view'; if (k === 'view') drawPrev(); } }, l);
        tabs.appendChild(b);
      });

      const JOURNALS = [['classico', 'Cl\u00e1ssico', 'Serifa, filete duplo, estilo de jornal di\u00e1rio'], ['moderno', 'Moderno', 'Sem serifa, limpo e arejado'], ['revista', 'Revista', 'T\u00edtulo grande, capa de largura total'], ['tabloide', 'Tablo\u00efde', 'T\u00edtulo forte com faixa de cor']];
      const FRAMES = [['nenhuma', 'Sem moldura'], ['simples', 'Simples'], ['dupla', 'Dupla'], ['destaque', 'Destaque']];
      const choice = (list, key) => h('div', { class: 'pick' }, list.map(([v, l, d]) => { const b = h('button', { type: 'button', class: 'pick__o' + (this.style[key] === v ? ' is-on' : ''), onclick: () => { this.style[key] = v; b.parentNode.querySelectorAll('.pick__o').forEach((x) => x.classList.remove('is-on')); b.classList.add('is-on'); } }, h('b', { text: l }), d ? h('small', { text: d }) : null); return b; }));

      const side = h('div', { class: 'ed__side' });
      side.appendChild(this.box('Estado', h('div', { class: 'bar' }, this.pill(a.status || 'rascunho'), a.reviewNote ? h('span', { class: 'hint', text: a.reviewNote }) : null), h('button', { class: 'btn', type: 'button', onclick: save }, 'Guardar'), err));
      if (!isNew) {
        const acts = h('div', { class: 'bar' });
        (ACTIONS[a.status] || []).forEach((act) => acts.appendChild(this.button(act, async () => {
          const body = { action: act };
          if (act === 'agendar') { const when = prompt('Data e hora (AAAA-MM-DD HH:MM)'); if (!when) return; body.scheduledAt = new Date(when.replace(' ', 'T')).toISOString(); }
          if (act === 'rejeitar') { body.note = prompt('Motivo da rejeicao') || ''; }
          await this.api.post('/api/admin/artigos/' + a.id + '/acao', body);
          this.refresh();
        }, act === 'publicar' ? '' : 'ghost')));
        acts.appendChild(this.button('eliminar', async () => {
          if (!confirm('Remover esta publica\u00e7\u00e3o de forma definitiva?')) return;
          await this.api.del('/api/admin/artigos/' + a.id);
          window.toast.ok('Publica\u00e7\u00e3o removida');
          this.app.go('/cordenacao/artigos');
        }, 'ghost'));
        side.appendChild(this.box('Fluxo editorial', acts));
      }
      side.appendChild(this.box('Publica\u00e7\u00e3o', ...pub.nodes));
      side.appendChild(this.box('Estilo de jornal', choice(JOURNALS, 'journal')));
      side.appendChild(this.box('Moldura das imagens', choice(FRAMES.map(([v, l]) => [v, l]), 'frame')));
      side.appendChild(this.box('Capa e imagens (m\u00e1x. 5)', this.coverBox, this.coverFile, this.button('Carregar capa', () => this.coverFile.click(), 'ghost'), h('p', { class: 'hint', text: 'JPG, PNG ou WebP. As imagens s\u00e3o otimizadas antes do envio.' })));
      side.appendChild(this.box('Extras', ...extra.nodes));
      if (!isNew) {
        const hist = await this.api.get('/api/admin/artigos/' + a.id + '/historico');
        side.appendChild(this.box('Hist\u00f3rico', h('ul', { class: 'timeline' }, hist.items.map((r) => h('li', {}, h('b', { text: 'v' + r.version + ' ' + r.action }), ' \u00b7 ' + r.author + ' \u00b7 ' + window.Dom.date(r.createdAt), r.version > 1 ? h('button', { class: 'linklike', type: 'button', onclick: () => this.showDiff(a.id, r.version - 1, r.version) }, ' ver diferencas') : null)))));
      }
      root.appendChild(h('div', { class: 'ed' }, h('div', { class: 'ed__main' }, this.box('', ...head.nodes), h('section', { class: 'box box--doc' }, tabs, pane.write, pane.view)), side));
    }

    imageIds() {
      const ids = new Set(this.editor.images());
      if (this.cover) ids.add(this.cover);
      return Array.from(ids);
    }

    drawCover() {
      window.Dom.clear(this.coverBox);
      if (this.cover && this.media[this.cover]) this.coverBox.appendChild(h('img', { src: this.media[this.cover], alt: '', draggable: 'false' }));
      else this.coverBox.appendChild(h('p', { class: 'hint', text: 'Sem capa escolhida: o portal usa uma imagem de arquivo.' }));
    }

    async upload(file) {
      const f = await window.ImageCompressor.run(file);
      if (f.size > 4 * 1024 * 1024) throw new Error('Imagem demasiado grande (maximo 4 MB)');
      const res = await this.api.upload('/api/admin/media/carregar?tipo=imagem', f, file.name);
      return res.item;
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
