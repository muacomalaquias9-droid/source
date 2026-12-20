(function () {
  class Feed {
    constructor() {
      this.notes = document.querySelector('[data-notes]');
      this.dot = document.querySelector('[data-unread]');
    }

    async loadNotes() {
      if (!this.notes) return;
      const data = await window.api.get('/api/notificacoes');
      this.notes.textContent = '';
      data.items.forEach((n) => this.add(n, false));
      this.dot.hidden = !data.unread;
    }

    add(n, prepend) {
      const li = document.createElement('li');
      li.className = n.read ? '' : 'is-new';
      const a = document.createElement(n.link ? 'a' : 'span');
      if (n.link && String(n.link).startsWith('/')) a.href = n.link;
      a.textContent = n.title;
      li.appendChild(a);
      if (prepend) this.notes.prepend(li); else this.notes.appendChild(li);
    }

    init() {
      if (document.body.dataset.logged === '1') {
        this.loadNotes().catch(() => {});
        window.realtime.on('notificacao', (n) => { if (this.notes) { this.add(n, true); this.dot.hidden = false; } });
        window.addEventListener('olho:notes', async () => {
          if (!this.dot || this.dot.hidden) return;
          try { await window.api.post('/api/notificacoes/lidas'); this.dot.hidden = true; } catch (e) { /* ignorado */ }
        });
      }
      window.realtime.on('ultima_hora', (d) => {
        const el = document.createElement('div');
        el.className = 'toast';
        const a = document.createElement('a');
        a.href = d.url;
        a.textContent = '\u26A1 ' + d.titulo;
        el.appendChild(a);
        const host = document.querySelector('[data-toasts]');
        if (host) { host.appendChild(el); setTimeout(() => el.remove(), 9000); }
      });
    }
  }

  window.Feed = Feed;
})();
