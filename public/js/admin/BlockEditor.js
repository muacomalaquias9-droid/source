(function () {
  const h = window.h;
  const LABELS = { p: 'Par\u00e1grafo', lead: 'Destaque de abertura', h2: 'T\u00edtulo', h3: 'Subt\u00edtulo', quote: 'Cita\u00e7\u00e3o', ul: 'Lista', ol: 'Lista numerada', box: 'Caixa de nota', hr: 'Linha separadora', img: 'Imagem' };
  const TEXT = ['p', 'lead', 'h2', 'h3', 'box', 'quote'];

  class ImageCompressor {
    static async run(file) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 600000) return file;
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
      return blob && blob.size < file.size ? new File([blob], 'imagem.jpg', { type: 'image/jpeg' }) : file;
    }
  }

  class BlockEditor {
    constructor(blocks, media, hooks) {
      this.blocks = (blocks || []).map((b) => ({ ...b }));
      this.media = { ...(media || {}) };
      this.hooks = hooks;
      this.focus = -1;
      this.el = h('div', { class: 'be' });
      this.bar = h('div', { class: 'be__bar' });
      this.list = h('div', { class: 'be__list' });
      this.file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', hidden: true, onchange: (e) => this.addImage(e.target.files[0]) });
      this.el.append(this.bar, this.list, this.file);
      this.buildBar();
      this.draw();
    }

    changed() { this.hooks.onChange(); }

    images() { return this.blocks.filter((b) => b.t === 'img').map((b) => b.id); }

    value() { return this.blocks.filter((b) => (b.t === 'hr') || (b.t === 'img' ? b.id : (b.items ? b.items.length : (b.x || '').trim()))); }

    buildBar() {
      const btn = (label, title, fn) => h('button', { type: 'button', class: 'be__b', title, onmousedown: (e) => e.preventDefault(), onclick: fn }, label);
      const kind = h('select', { class: 'be__sel', 'aria-label': 'Estilo do bloco', onchange: (e) => { this.convert(this.focus, e.target.value); } }, ['p', 'lead', 'h2', 'h3', 'quote', 'ul', 'ol', 'box'].map((t) => h('option', { value: t }, LABELS[t])));
      this.kind = kind;
      const ins = (t) => () => this.insert(t);
      this.bar.append(kind, btn(h('b', { text: 'B' }), 'Negrito', () => this.wrap('**', '**')), btn(h('i', { text: 'I' }), 'It\u00e1lico', () => this.wrap('*', '*')), btn('\ud83d\udd17', 'Ligacao', () => this.link()), h('span', { class: 'be__sep' }),
        btn('T\u00edtulo', 'Inserir t\u00edtulo', ins('h2')), btn('Subt.', 'Inserir subt\u00edtulo', ins('h3')), btn('\u201c \u201d', 'Inserir cita\u00e7\u00e3o', ins('quote')), btn('\u2022 Lista', 'Lista', ins('ul')), btn('1. Lista', 'Lista numerada', ins('ol')), btn('Caixa', 'Caixa de nota', ins('box')), btn('\u2015', 'Linha separadora', ins('hr')), btn('Imagem', 'Inserir imagem', () => this.pickImage()));
    }

    textarea() { return this.list.querySelectorAll('textarea')[0] ? this.active : null; }

    wrap(a, b) {
      const t = this.active;
      if (!t) return;
      const s = t.selectionStart;
      const e = t.selectionEnd;
      const sel = t.value.slice(s, e) || 'texto';
      t.setRangeText(a + sel + b, s, e, 'select');
      t.dispatchEvent(new Event('input'));
      t.focus();
    }

    link() {
      const t = this.active;
      if (!t) return;
      const url = prompt('Endere\u00e7o da liga\u00e7\u00e3o (https://...)');
      if (!url || !/^https:\/\//.test(url)) return;
      const s = t.selectionStart;
      const e = t.selectionEnd;
      t.setRangeText('[' + (t.value.slice(s, e) || 'texto da liga\u00e7\u00e3o') + '](' + url + ')', s, e, 'end');
      t.dispatchEvent(new Event('input'));
      t.focus();
    }

    insert(t) {
      const at = this.focus >= 0 ? this.focus + 1 : this.blocks.length;
      const b = t === 'hr' ? { t } : (t === 'ul' || t === 'ol') ? { t, items: [''] } : t === 'quote' ? { t, x: '', by: '' } : { t, x: '' };
      this.blocks.splice(at, 0, b);
      this.focus = at;
      this.draw(true);
      this.changed();
    }

    convert(i, to) {
      const b = this.blocks[i];
      if (!b || b.t === 'img' || b.t === 'hr') return;
      const text = b.items ? b.items.join('\n') : b.x || '';
      if (to === 'ul' || to === 'ol') this.blocks[i] = { t: to, items: text.split('\n').filter(Boolean).length ? text.split('\n').filter(Boolean) : [''] };
      else this.blocks[i] = to === 'quote' ? { t: to, x: text.replace(/\n/g, ' '), by: b.by || '' } : { t: to, x: text.replace(/\n/g, ' ') };
      this.draw(true);
      this.changed();
    }

    move(i, d) {
      const j = i + d;
      if (j < 0 || j >= this.blocks.length) return;
      [this.blocks[i], this.blocks[j]] = [this.blocks[j], this.blocks[i]];
      this.focus = j;
      this.draw();
      this.changed();
    }

    drop(i) {
      this.blocks.splice(i, 1);
      this.focus = Math.min(this.focus, this.blocks.length - 1);
      this.draw();
      this.changed();
    }

    pickImage() {
      if (this.hooks.slotsLeft() <= 0) { window.toast.error('Maximo de 5 imagens por noticia atingido'); return; }
      this.file.value = '';
      this.file.click();
    }

    async addImage(file) {
      if (!file) return;
      try {
        const up = await this.hooks.upload(file);
        this.media[up.id] = '/media/' + up.storedName;
        const at = this.focus >= 0 ? this.focus + 1 : this.blocks.length;
        this.blocks.splice(at, 0, { t: 'img', id: up.id, x: '' });
        this.focus = at;
        this.draw();
        this.changed();
      } catch (e) { window.toast.error(e.message); }
    }

    grow(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }

    draw(refocus) {
      window.Dom.clear(this.list);
      this.active = null;
      if (!this.blocks.length) this.list.append(h('p', { class: 'be__empty', text: 'Comece a escrever: use a barra acima para inserir t\u00edtulos, cita\u00e7\u00f5es, listas, caixas e imagens.' }), h('button', { type: 'button', class: 'btn btn--sm', onclick: () => this.insert('p') }, 'Primeiro par\u00e1grafo'));
      this.blocks.forEach((b, i) => {
        const body = this.body(b, i);
        const tools = h('div', { class: 'blk__t' }, h('span', { class: 'blk__n', text: LABELS[b.t] }), h('button', { type: 'button', title: 'Subir', onclick: () => this.move(i, -1) }, '\u2191'), h('button', { type: 'button', title: 'Descer', onclick: () => this.move(i, 1) }, '\u2193'), h('button', { type: 'button', title: 'Remover bloco', onclick: () => this.drop(i) }, '\u00d7'));
        this.list.appendChild(h('div', { class: 'blk blk--' + b.t + (i === this.focus ? ' is-on' : '') }, tools, body));
      });
      this.list.querySelectorAll('textarea').forEach((t) => this.grow(t));
      if (refocus) { const t = this.list.querySelector('.blk.is-on textarea'); if (t) t.focus(); }
    }

    body(b, i) {
      const on = (t) => { t.addEventListener('focus', () => { this.focus = i; this.active = t; this.kind.value = TEXT.includes(b.t) || b.items ? b.t : 'p'; this.list.querySelectorAll('.blk').forEach((x, n) => x.classList.toggle('is-on', n === i)); }); return t; };
      if (b.t === 'hr') return h('hr', { class: 'be__hr' });
      if (b.t === 'img') {
        return h('div', { class: 'be__img' }, h('img', { src: this.media[b.id] || '', alt: '', draggable: 'false' }), h('div', {}, h('input', { value: b.x || '', placeholder: 'Legenda da imagem', maxlength: 300, oninput: (e) => { b.x = e.target.value; this.changed(); } }), h('button', { type: 'button', class: 'btn btn--sm btn--ghost', onclick: () => this.hooks.setCover(b.id) }, 'Usar como capa')));
      }
      if (b.items) {
        const t = h('textarea', { class: 'be__t', rows: 3, placeholder: 'Um item por linha', value: b.items.join('\n'), oninput: (e) => { b.items = e.target.value.split('\n'); this.grow(e.target); this.changed(); } });
        return on(t);
      }
      const t = on(h('textarea', { class: 'be__t be__t--' + b.t, rows: 1, placeholder: b.t === 'quote' ? 'Texto da cita\u00e7\u00e3o' : LABELS[b.t], value: b.x || '', oninput: (e) => { b.x = e.target.value; this.grow(e.target); this.changed(); } }));
      if (b.t !== 'quote') return t;
      return h('div', {}, t, h('input', { class: 'be__by', value: b.by || '', placeholder: 'Autor da cita\u00e7\u00e3o (opcional)', maxlength: 120, oninput: (e) => { b.by = e.target.value; this.changed(); } }));
    }
  }

  window.BlockEditor = BlockEditor;
  window.ImageCompressor = ImageCompressor;
})();
