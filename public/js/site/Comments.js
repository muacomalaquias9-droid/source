(function () {
  const EMOJIS = ['\u{1F44D}', '\u2764\uFE0F', '\u{1F525}', '\u{1F44F}', '\u{1F914}'];

  class Comments {
    constructor(root, articleId) {
      this.root = root;
      this.id = articleId;
      this.thread = root.querySelector('[data-thread]');
      this.count = root.querySelector('[data-count]');
      this.composer = root.querySelector('[data-composer]');
      this.mentions = root.querySelector('[data-mentions]');
      this.can = root.dataset.can === '1';
      this.parent = '';
      this.order = 'recentes';
      this.timer = null;
    }

    async load() {
      const data = await window.api.get('/api/artigos/' + this.id + '/comentarios?ordem=' + this.order);
      this.items = data.items;
      this.render();
    }

    el(tag, cls, text) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text !== undefined) e.textContent = text;
      return e;
    }

    renderText(container, text) {
      const parts = text.split(/(@[a-zA-Z0-9_.]{3,30})/g);
      parts.forEach((p) => {
        if (/^@[a-zA-Z0-9_.]{3,30}$/.test(p)) container.appendChild(this.el('span', 'mention', p));
        else container.appendChild(document.createTextNode(p));
      });
    }

    node(c, reply) {
      const wrap = this.el('div', reply ? 'cmt cmt__reply' : 'cmt');
      const av = this.el('span', 'avatar avatar--sm', (c.author.name || '?').slice(0, 1).toUpperCase());
      av.style.background = c.author.avatarColor;
      const body = this.el('div', 'cmt__body');
      const head = this.el('div', 'cmt__head');
      const name = this.el('strong', '', c.author.name);
      head.append(name, this.el('span', '', new Date(c.createdAt).toLocaleString(document.documentElement.lang)));
      const text = this.el('p', 'cmt__text');
      this.renderText(text, c.text);
      const acts = this.el('div', 'cmt__acts');
      EMOJIS.forEach((emoji) => {
        const found = c.reactions.find((r) => r.emoji === emoji);
        const b = this.el('button', 'react' + (found && found.mine ? ' is-on' : ''), emoji + (found ? ' ' + found.count : ''));
        b.type = 'button';
        b.disabled = !this.can;
        b.addEventListener('click', async () => { try { await window.api.post('/api/comentarios/' + c.id + '/reaccao', { emoji }); this.load(); } catch (e) { window.toast.error(e.message); } });
        acts.appendChild(b);
      });
      if (this.can && !reply) {
        const r = this.el('button', 'linklike', window.i18n.t('article.reply', 'Responder'));
        r.type = 'button';
        r.addEventListener('click', () => { this.parent = c.id; this.composer.querySelector('textarea').value = '@' + c.author.name.split(' ')[0].toLowerCase() + ' '; this.composer.querySelector('textarea').focus(); });
        acts.appendChild(r);
      }
      if (c.mine) {
        const d = this.el('button', 'linklike', '\u2715');
        d.type = 'button';
        d.addEventListener('click', async () => { await window.api.del('/api/comentarios/' + c.id); this.load(); });
        acts.appendChild(d);
      }
      body.append(head, text, acts);
      wrap.append(av, body);
      return wrap;
    }

    render() {
      this.thread.textContent = '';
      this.count.textContent = this.items.length ? String(this.items.length) : '';
      if (!this.items.length) { this.thread.appendChild(this.el('p', 'hint', window.i18n.t('article.no_comments', ''))); return; }
      const roots = this.items.filter((c) => !c.parentId);
      roots.forEach((c) => {
        this.thread.appendChild(this.node(c, false));
        this.items.filter((r) => r.parentId === c.id).reverse().forEach((r) => this.thread.appendChild(this.node(r, true)));
      });
    }

    bindSort() {
      const seg = this.root.querySelector('[data-sort]');
      if (!seg) return;
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-order]');
        if (!b) return;
        this.order = b.dataset.order;
        seg.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b));
        this.load().catch(() => {});
      });
    }

    bindComposer() {
      if (!this.composer) return;
      const at = this.composer.querySelector('[data-at]');
      if (at) at.addEventListener('click', () => { const t = this.composer.querySelector('textarea'); t.value += (t.value && !t.value.endsWith(' ') ? ' ' : '') + '@'; t.focus(); t.dispatchEvent(new Event('input')); });
      const ta = this.composer.querySelector('textarea');
      this.composer.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const res = await window.api.post('/api/artigos/' + this.id + '/comentarios', { text: ta.value, parentId: this.parent });
          ta.value = '';
          this.parent = '';
          if (res.pending) window.toast.show(window.i18n.t('common.saved', 'OK'));
          this.load();
        } catch (err) { window.toast.error(err.message); }
      });
      ta.addEventListener('input', () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.suggest(ta), 180); });
    }

    async suggest(ta) {
      const m = ta.value.slice(0, ta.selectionStart).match(/@([a-zA-Z0-9_.]{1,30})$/);
      if (!m) { this.mentions.hidden = true; return; }
      try {
        const data = await window.api.get('/api/utilizadores/mencoes?q=' + encodeURIComponent(m[1]));
        this.mentions.textContent = '';
        data.users.forEach((u) => {
          const li = this.el('li', '');
          const av = this.el('span', 'avatar avatar--sm', u.name.slice(0, 1).toUpperCase());
          av.style.background = u.avatarColor;
          li.append(av, this.el('span', '', u.name + ' @' + u.username));
          li.addEventListener('mousedown', (ev) => {
            ev.preventDefault();
            const before = ta.value.slice(0, ta.selectionStart).replace(/@[a-zA-Z0-9_.]{1,30}$/, '@' + u.username + ' ');
            ta.value = before + ta.value.slice(ta.selectionStart);
            this.mentions.hidden = true;
            ta.focus();
          });
          this.mentions.appendChild(li);
        });
        this.mentions.hidden = !data.users.length;
      } catch (e) { this.mentions.hidden = true; }
    }

    start() {
      this.bindSort();
      this.bindComposer();
      this.load().catch(() => {});
      window.realtime.on('comentario', (d) => { if (this.root.isConnected && d.artigo === this.id) this.load().catch(() => {}); });
    }
  }

  window.Comments = Comments;
})();
