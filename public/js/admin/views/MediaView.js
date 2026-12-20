(function () {
  const h = window.h;

  class MediaView extends window.BaseView {
    get title() { return 'Biblioteca de media'; }

    async render(root) {
      const d = await this.api.get('/api/admin/media');
      const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true, onchange: async (e) => { for (const f of e.target.files) { try { await this.api.upload('/api/admin/media/carregar', f, f.name); } catch (x) { window.toast.error(x.message); } } this.refresh(); } });
      root.appendChild(h('div', { class: 'bar' }, file, this.button('Carregar imagens', () => file.click()), this.button('Incorporar video (YouTube/Vimeo)', () => this.dialog('Incorporar', [{ name: 'url', label: 'URL' }, { name: 'caption', label: 'Legenda' }], {}, (v) => this.api.post('/api/admin/media/incorporar', v)), 'ghost'),
        h('span', { class: 'hint', text: 'PNG, JPEG, WebP e GIF. Validacao por assinatura do ficheiro; SVG nao e aceite.' })));
      root.appendChild(h('div', { class: 'grid-media' }, d.items.map((m) => h('div', { class: 'mi', onclick: () => this.edit(m) }, m.kind === 'imagem' || m.mime ? h('img', { src: m.url, alt: m.alt, loading: 'lazy' }) : h('div', { class: 'hint', text: m.embedUrl }), h('small', { text: m.filename + ' \u00b7 id ' + m.id })))));
    }

    edit(m) {
      this.dialog('Imagem ' + m.id, [{ name: 'alt', label: 'Texto alternativo' }, { name: 'caption', label: 'Legenda' }, { name: 'attribution', label: 'Credito / autor' }], m, (v) => this.api.put('/api/admin/media/' + m.id, v));
      this.app.modal.box.appendChild(h('div', { class: 'bar' }, this.button('Remover', async () => { if (await this.app.modal.confirm('Remover ficheiro?')) { await this.api.del('/api/admin/media/' + m.id); this.refresh(); } }, 'danger')));
    }
  }

  window.MediaView = MediaView;
})();
