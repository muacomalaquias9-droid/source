(function () {
  const h = window.h;

  class LanguagesView extends window.BaseView {
    get title() { return 'Idiomas e traducoes'; }

    async render(root) {
      this.lang = this.lang || 'en';
      const d = await this.api.get('/api/admin/idiomas');
      root.appendChild(h('div', { class: 'bar' }, this.button('Adicionar idioma', () => this.dialog('Novo idioma', [{ name: 'code', label: 'Codigo (ex.: it)' }, { name: 'name', label: 'Nome' }, { name: 'rtl', label: 'Escrita da direita para a esquerda', type: 'checkbox' }], {}, (v) => this.api.post('/api/admin/idiomas', v)))));
      root.appendChild(this.box('Idiomas', this.table([{ label: 'Codigo', key: 'code' }, { label: 'Nome', key: 'name' }, { label: 'Cobertura', render: (r) => { const c = d.coverage[r.code]; return c === undefined ? '' : (typeof c === 'number' ? Math.round(c * (c <= 1 ? 100 : 1)) + '%' : JSON.stringify(c)); } }, { label: '', render: (r) => this.button('Editar traducoes', () => { this.lang = r.code; this.refresh(); }, 'ghost') }], d.languages)));
      const t = await this.api.get('/api/admin/traducoes/' + this.lang);
      const keys = Object.keys(t.strings).sort();
      const rows = keys.map((k) => {
        const input = h('input', { value: t.strings[k], onchange: async (e) => { await this.api.put('/api/admin/traducoes/' + this.lang, { key: k, value: e.target.value }); window.toast.ok('Guardado'); } });
        return h('tr', {}, h('td', { class: 'mono', text: k }), h('td', {}, input));
      });
      root.appendChild(this.box('Traducoes: ' + this.lang + (t.missing.length ? ' (' + t.missing.length + ' em falta)' : ''), h('p', { class: 'hint', text: 'Traduz a interface e as seccoes. Artigos so aparecem traduzidos quando a traducao e fornecida no editor.' }), h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('tbody', {}, rows)))));
    }
  }

  window.LanguagesView = LanguagesView;
})();
