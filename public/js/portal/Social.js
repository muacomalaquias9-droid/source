(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const csrf = () => { const m = $('meta[name="csrf-token"]'); return m ? m.content : ''; };

  async function call(method, url, body) {
    const init = { method, credentials: 'same-origin', headers: { Accept: 'application/json', 'X-CSRF-Token': csrf() } };
    if (body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
    const res = await fetch(url, init);
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok || (data && data.ok === false)) {
      const e = (data && data.erro) || {};
      throw new Error(e.campos ? Object.values(e.campos).join('. ') : e.mensagem || 'Não foi possível concluir o pedido');
    }
    return data;
  }

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

  class Social {
    constructor(root) {
      this.root = root;
      this.id = root.dataset.social;
      this.list = $('[data-cm-list]', root);
      this.signature = '';
      this.busy = false;
      $$('[data-react]', root).forEach((b) => b.addEventListener('click', () => this.react(b.dataset.react)));
      const form = $('[data-cm-form]', root);
      if (form) form.addEventListener('submit', (e) => this.comment(e, form));
      this.load();
      setInterval(() => { if (!document.hidden) this.load(); }, 5000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) this.load(); });
    }

    async load() {
      if (this.busy) return;
      this.busy = true;
      try {
        const d = await call('GET', '/api/artigos/' + this.id + '/social');
        this.paint(d);
        this.comments(d.comments);
      } catch (e) { this.signature = ''; } finally { this.busy = false; }
    }

    paint(d) {
      $$('[data-react]', this.root).forEach((b) => {
        $('b', b).textContent = d.counts[b.dataset.react] || 0;
        b.classList.toggle('on', d.mine === b.dataset.react);
        b.disabled = !!d.mine;
        b.setAttribute('aria-pressed', d.mine === b.dataset.react ? 'true' : 'false');
      });
    }

    comments(items) {
      const signature = items.map((c) => c.id).join(',');
      $('[data-cm-count]', this.root).textContent = items.length;
      if (signature === this.signature) return;
      this.signature = signature;
      this.list.textContent = '';
      items.forEach((c) => {
        const item = el('div', 'cm__item');
        const body = el('div', 'cm__body');
        const head = el('div');
        const name = el('a', '', c.author.name);
        if (c.author.url) name.href = c.author.url;
        const strong = el('strong');
        strong.appendChild(name);
        head.append(strong, el('small', '', new Date(c.createdAt).toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' })));
        body.append(head, el('p', '', c.text));
        if (c.removable) {
          const del = el('button', 'cm__del', 'Eliminar');
          del.type = 'button';
          del.addEventListener('click', async () => {
            if (!confirm('Eliminar este comentário?')) return;
            try { await call('DELETE', '/api/comentarios/' + c.id); this.signature = ''; this.load(); } catch (e) { alert(e.message); }
          });
          body.appendChild(del);
        }
        item.append(el('span', 'ava', c.author.name.charAt(0).toUpperCase()), body);
        this.list.appendChild(item);
      });
    }

    async react(type) {
      try { this.paint(await call('POST', '/api/artigos/' + this.id + '/reaccao', { type })); } catch (e) { alert(e.message); }
    }

    async comment(event, form) {
      event.preventDefault();
      const err = $('[data-error]', form);
      const ok = $('[data-ok]', form);
      const button = $('[type=submit]', form);
      err.hidden = true;
      ok.hidden = true;
      button.disabled = true;
      try {
        const res = await call('POST', '/api/artigos/' + this.id + '/comentarios', { text: form.elements.text.value });
        form.reset();
        ok.hidden = !res.pending;
        this.signature = '';
        await this.load();
      } catch (e) { err.textContent = e.message; err.hidden = false; } finally { button.disabled = false; }
    }
  }

  class Reader {
    constructor() {
      $$('[data-reader]').forEach((f) => f.addEventListener('submit', (e) => this.submit(e, f)));
      const exit = $('[data-reader-exit]');
      if (exit) exit.addEventListener('click', async () => { await call('POST', '/api/leitor/sair', {}); location.href = '/'; });
    }

    async submit(event, form) {
      event.preventDefault();
      const kind = form.dataset.reader;
      const err = $('[data-error]', form);
      const ok = $('[data-ok]', form);
      const button = $('[type=submit]', form);
      const data = {};
      new FormData(form).forEach((v, k) => { data[k] = v; });
      if (kind === 'eliminar' && !confirm('Eliminar a sua conta de forma definitiva?')) return;
      err.hidden = true;
      if (ok) ok.hidden = true;
      button.disabled = true;
      try {
        await call('POST', '/api/leitor/' + kind, data);
        if (kind === 'entrar' || kind === 'registar') location.href = '/conta';
        else if (kind === 'eliminar') location.href = '/';
        else { if (ok) ok.hidden = false; if (kind === 'senha') form.reset(); }
      } catch (e) { err.textContent = e.message; err.hidden = false; } finally { button.disabled = false; }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    new Reader();
    const root = $('[data-social]');
    if (root) new Social(root);
  });
})();
