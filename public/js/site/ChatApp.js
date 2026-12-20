(function () {
  const LIST_KEY = 'olho_ia_list';
  const CUR_KEY = 'olho_ia_atual';

  class Markdown {
    static inline(parent, text) {
      const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*)/g;
      let last = 0;
      let m;
      while ((m = re.exec(text))) {
        if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
        const t = m[0];
        if (t.startsWith('**')) { const b = document.createElement('strong'); b.textContent = t.slice(2, -2); parent.appendChild(b); }
        else if (t.startsWith('`')) { const c = document.createElement('code'); c.textContent = t.slice(1, -1); parent.appendChild(c); }
        else if (t.startsWith('[')) {
          const parts = t.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
          if (parts && /^(https?:\/\/|\/(?!\/))/.test(parts[2])) { const a = document.createElement('a'); a.href = parts[2]; a.textContent = parts[1]; if (parts[2][0] !== '/') { a.target = '_blank'; a.rel = 'noopener noreferrer'; } parent.appendChild(a); }
          else parent.appendChild(document.createTextNode(t));
        } else { const i = document.createElement('em'); i.textContent = t.slice(1, -1); parent.appendChild(i); }
        last = m.index + t.length;
      }
      if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
    }

    static render(root, text) {
      root.textContent = '';
      const lines = String(text).split('\n');
      let list = null;
      let code = null;
      for (const line of lines) {
        if (/^```/.test(line)) {
          if (code) { root.appendChild(code); code = null; } else { code = document.createElement('pre'); code.appendChild(document.createElement('code')); }
          list = null;
          continue;
        }
        if (code) { code.firstChild.textContent += (code.firstChild.textContent ? '\n' : '') + line; continue; }
        const li = line.match(/^\s*(?:[\u2022*-]|\d+[.)])\s+(.*)$/);
        if (li) {
          if (!list) { list = document.createElement(/^\s*\d/.test(line) ? 'ol' : 'ul'); root.appendChild(list); }
          const item = document.createElement('li');
          Markdown.inline(item, li[1]);
          list.appendChild(item);
          continue;
        }
        list = null;
        if (!line.trim()) continue;
        const h = line.match(/^(#{1,3})\s+(.*)$/);
        const p = document.createElement(h ? 'h4' : 'p');
        Markdown.inline(p, h ? h[2] : line);
        root.appendChild(p);
      }
      if (code) root.appendChild(code);
    }
  }

  class ChatApp {
    constructor(root) {
      this.root = root;
      this.q = (s) => root.querySelector(s);
      this.log = this.q('[data-log]');
      this.empty = this.q('[data-empty]');
      this.input = this.q('[data-input]');
      this.list = this.q('[data-list]');
      this.filesBox = this.q('[data-files]');
      this.fileInput = this.q('[data-file]');
      this.logged = root.dataset.logged === '1';
      this.key = '';
      this.busy = false;
      this.web = true;
      this.pending = [];
      this.abort = null;
      this.stick = true;
      this.main = root.querySelector('[data-main]');
      this.icons = root.ownerDocument.querySelector('template[data-icons]');
      this.name = (root.dataset.name || '').trim();
    }

    icon(name) {
      const src = this.icons && this.icons.content.querySelector('[data-i="' + name + '"] svg');
      return src ? src.cloneNode(true) : document.createTextNode('');
    }

    mode(chat) {
      this.main.classList.toggle('is-chat', chat);
    }

    store(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
    }

    save(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignorado */ }
    }

    init() {
      this.web = this.store('olho_ia_web', true) !== false;
      this.q('[data-act="web"]').classList.toggle('is-on', this.web);
      this.photoInput = this.q('[data-photo]');
      const greet = this.q('[data-greet]');
      if (greet) greet.textContent = this.name ? this.name.split(/\s+/)[0] : '';
      this.photoInput.addEventListener('change', () => { this.addFiles([...this.photoInput.files]); this.photoInput.value = ''; });
      this.root.addEventListener('click', (e) => {
        const t = e.target.closest('[data-act],[data-ask]');
        if (!t) return;
        if (t.dataset.ask) { this.input.value = t.dataset.ask; this.send(); return; }
        const a = t.dataset.act;
        if (a === 'new') this.reset();
        else if (a === 'open-side') this.root.classList.add('side-open');
        else if (a === 'close-side') this.root.classList.remove('side-open');
        else if (a === 'attach') this.fileInput.click();
        else if (a === 'photo') this.photoInput.click();
        else if (a === 'stop' && this.abort) this.abort.abort();
        else if (a === 'web') { this.web = !this.web; t.classList.toggle('is-on', this.web); t.setAttribute('aria-pressed', String(this.web)); this.save('olho_ia_web', this.web); }
      });
      this.q('[data-composer]').addEventListener('submit', (e) => { e.preventDefault(); this.send(); });
      this.input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.send(); } });
      this.input.addEventListener('input', () => this.grow());
      this.fileInput.addEventListener('change', () => { this.addFiles([...this.fileInput.files]); this.fileInput.value = ''; });
      document.addEventListener('paste', (e) => { const f = [...(e.clipboardData ? e.clipboardData.files : [])]; if (f.length) { e.preventDefault(); this.addFiles(f); } });
      ['dragover', 'drop'].forEach((n) => this.root.addEventListener(n, (e) => { e.preventDefault(); if (n === 'drop') this.addFiles([...e.dataTransfer.files]); }));
      this.log.addEventListener('scroll', () => { this.stick = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 80; }, { passive: true });
      this.fit();
      if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.fit());
      this.loadList().then(() => {
        const params = new URLSearchParams(location.search);
        const wanted = params.get('c') || (params.get('q') ? '' : this.store(CUR_KEY, ''));
        if (params.get('q')) { this.input.value = params.get('q'); history.replaceState({}, '', '/ia'); this.send(); }
        else if (wanted) this.open(wanted); else this.input.focus();
      });
    }

    fit() {
      this.root.style.height = (window.visualViewport ? window.visualViewport.height : innerHeight) + 'px';
    }

    grow() {
      this.input.style.height = 'auto';
      this.input.style.height = Math.min(this.input.scrollHeight, 150) + 'px';
    }

    reset() {
      if (this.busy) return;
      this.key = '';
      this.save(CUR_KEY, '');
      this.log.querySelectorAll('.msg').forEach((m) => m.remove());
      this.empty.hidden = false;
      this.mode(false);
      this.pending = [];
      this.renderFiles();
      this.root.classList.remove('side-open');
      history.replaceState({}, '', '/ia');
      this.markActive();
      this.input.focus();
    }

    async loadList() {
      let items = [];
      if (this.logged) { try { items = (await window.api.get('/api/ia/conversas')).items; } catch (e) { items = []; } }
      else items = this.store(LIST_KEY, []);
      this.items = items;
      this.renderList();
    }

    renderList() {
      this.list.textContent = '';
      this.items.forEach((c) => {
        const row = document.createElement('div');
        row.className = 'iaitem';
        row.dataset.key = c.key;
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'iaitem__t';
        open.textContent = c.title;
        open.addEventListener('click', () => { if (!this.busy) { this.open(c.key); this.root.classList.remove('side-open'); } });
        const ren = document.createElement('button');
        ren.type = 'button';
        ren.className = 'iaitem__b';
        ren.setAttribute('aria-label', 'Renomear');
        ren.appendChild(this.icon('editar'));
        ren.addEventListener('click', () => this.rename(c));
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'iaitem__b';
        del.setAttribute('aria-label', 'Apagar');
        del.appendChild(this.icon('lixo'));
        del.addEventListener('click', () => this.remove(c));
        row.append(open, ren, del);
        this.list.appendChild(row);
      });
      this.markActive();
    }

    markActive() {
      this.list.querySelectorAll('.iaitem').forEach((r) => r.classList.toggle('is-on', r.dataset.key === this.key));
    }

    remember(key, title) {
      const found = this.items.find((c) => c.key === key);
      if (found) found.title = title || found.title;
      else this.items.unshift({ key, title: title || 'Nova conversa' });
      if (!this.logged) this.save(LIST_KEY, this.items.slice(0, 60));
      this.renderList();
    }

    async rename(c) {
      const title = prompt('Novo t\u00edtulo', c.title);
      if (!title || !title.trim()) return;
      try { await window.api.patch('/api/ia/conversa/' + c.key, { title: title.trim() }); c.title = title.trim(); if (!this.logged) this.save(LIST_KEY, this.items); this.renderList(); } catch (e) { window.toast && window.toast.error(e.message); }
    }

    async remove(c) {
      if (!confirm('Apagar esta conversa e os anexos?')) return;
      try { await window.api.del('/api/ia/conversa/' + c.key); } catch (e) { /* ignorado */ }
      this.items = this.items.filter((x) => x.key !== c.key);
      if (!this.logged) this.save(LIST_KEY, this.items);
      if (this.key === c.key) this.reset(); else this.renderList();
    }

    async open(key) {
      try {
        const data = await window.api.get('/api/ia/conversa/' + key);
        this.key = data.key;
        this.save(CUR_KEY, this.key);
        this.log.querySelectorAll('.msg').forEach((m) => m.remove());
        this.empty.hidden = data.items.length > 0;
        this.mode(data.items.length > 0);
        data.items.forEach((m) => {
          const el = this.bubble(m.role === 'ia' ? 'ia' : 'me', m.text, m.files);
          if (m.role === 'ia') this.decorate(el, { refs: m.refs, id: m.id, feedback: m.feedback });
        });
        history.replaceState({}, '', '/ia?c=' + this.key);
        this.markActive();
        this.scroll(true);
      } catch (e) {
        this.save(CUR_KEY, '');
        this.key = '';
      }
    }

    scroll(force) {
      if (force || this.stick) this.log.scrollTop = this.log.scrollHeight;
    }

    bubble(kind, text, files) {
      this.empty.hidden = true;
      this.mode(true);
      const el = document.createElement('div');
      el.className = 'msg msg--' + kind;
      const who = document.createElement('div');
      who.className = 'msg__who';
      if (kind === 'ia') { who.appendChild(this.icon('olho')); const n = document.createElement('span'); n.textContent = 'O OLHO IA'; who.appendChild(n); }
      else { const av = document.createElement('span'); av.className = 'avatar'; av.style.background = '#4f6bed'; av.textContent = (this.name || 'Eu').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase(); const n = document.createElement('span'); n.textContent = this.name ? this.name.split(/\s+/)[0] : 'Voc\u00ea'; who.append(av, n); }
      el.appendChild(who);
      if (files && files.length) {
        const box = document.createElement('div');
        box.className = 'msg__files';
        files.forEach((f) => {
          if (f.kind === 'imagem') { const img = document.createElement('img'); img.src = '/api/ia/anexo/' + f.id; img.alt = f.name; img.loading = 'lazy'; box.appendChild(img); }
          else { const s = document.createElement('span'); s.className = 'filechip'; s.textContent = f.name; box.appendChild(s); }
        });
        el.appendChild(box);
      }
      const body = document.createElement('div');
      body.className = 'msg__body';
      if (kind === 'ia') Markdown.render(body, text); else body.textContent = text;
      if (text || kind === 'ia') el.appendChild(body);
      this.log.appendChild(el);
      this.scroll(true);
      return el;
    }

    decorate(el, data) {
      if (data.refs && data.refs.length) {
        const box = document.createElement('div');
        box.className = 'msg__refs';
        data.refs.slice(0, 5).forEach((r) => {
          if (!r || !r.url || !/^(https?:\/\/|\/(?!\/))/.test(r.url)) return;
          const a = document.createElement('a');
          a.href = r.url;
          if (r.url[0] !== '/') { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          const t = document.createElement('b');
          t.textContent = r.title || r.url;
          const s = document.createElement('small');
          s.textContent = r.meta || '';
          a.append(t, s);
          box.appendChild(a);
        });
        if (box.children.length) el.appendChild(box);
      }
      const bar = document.createElement('div');
      bar.className = 'msg__bar';
      const mk = (label, svg, fn) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.appendChild(this.icon(svg)); b.addEventListener('click', () => fn(b)); bar.appendChild(b); return b; };
      mk('Copiar', 'copiar', async (b) => { try { await navigator.clipboard.writeText(el.querySelector('.msg__body').innerText); b.classList.add('is-on'); setTimeout(() => b.classList.remove('is-on'), 1200); } catch (e) { /* ignorado */ } });
      mk('Gostei', 'gostar', (b) => this.vote(data.id, 1, bar, b));
      mk('N\u00e3o gostei', 'naogostar', (b) => this.vote(data.id, -1, bar, b));
      mk('Gerar outra vez', 'repetir', () => this.regenerate());
      if (data.feedback) bar.querySelectorAll('button')[data.feedback > 0 ? 1 : 2].classList.add('is-on');
      el.appendChild(bar);
    }

    async vote(id, value, bar, btn) {
      if (!id) return;
      try { await window.api.post('/api/ia/feedback', { id, value }); bar.querySelectorAll('button').forEach((b) => b.classList.remove('is-on')); btn.classList.add('is-on'); } catch (e) { /* ignorado */ }
    }

    regenerate() {
      if (this.busy) return;
      const mine = [...this.log.querySelectorAll('.msg--me .msg__body')].pop();
      if (!mine) return;
      this.input.value = mine.textContent;
      this.send();
    }

    async addFiles(files) {
      for (const f of files.slice(0, 5 - this.pending.length)) {
        if (f.size > 8 * 1024 * 1024) { window.toast && window.toast.error(f.name + ': m\u00e1ximo 8 MB'); continue; }
        const chip = { name: f.name || 'captura.png', state: 'a enviar', id: '' };
        this.pending.push(chip);
        this.renderFiles();
        try {
          const res = await fetch('/api/ia/anexo?nome=' + encodeURIComponent(chip.name), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/octet-stream', 'X-CSRF-Token': window.api.csrf }, body: f });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error((data.erro && data.erro.mensagem) || 'falha');
          chip.id = data.file.id;
          chip.kind = data.file.kind;
          chip.state = '';
          if (f.type && f.type.startsWith('image/')) chip.preview = URL.createObjectURL(f);
        } catch (e) {
          this.pending = this.pending.filter((p) => p !== chip);
          window.toast && window.toast.error(chip.name + ': ' + e.message);
        }
        this.renderFiles();
      }
    }

    renderFiles() {
      this.filesBox.textContent = '';
      this.pending.forEach((p) => {
        const c = document.createElement('div');
        c.className = 'filechip' + (p.state ? ' is-busy' : '');
        if (p.preview) { const img = document.createElement('img'); img.src = p.preview; img.alt = ''; c.appendChild(img); }
        const n = document.createElement('span');
        n.textContent = p.name + (p.state ? ' \u2026' : '');
        const x = document.createElement('button');
        x.type = 'button';
        x.appendChild(this.icon('fechar'));
        x.setAttribute('aria-label', 'Remover');
        x.addEventListener('click', () => { this.pending = this.pending.filter((q) => q !== p); this.renderFiles(); });
        c.append(n, x);
        this.filesBox.appendChild(c);
      });
    }

    setBusy(on) {
      this.busy = on;
      this.q('[data-send]').hidden = on;
      this.q('[data-act="stop"]').hidden = !on;
    }

    async send() {
      const text = this.input.value.trim();
      const ready = this.pending.filter((p) => p.id);
      if ((!text && !ready.length) || this.busy || this.pending.some((p) => p.state)) return;
      this.setBusy(true);
      this.input.value = '';
      this.grow();
      const files = ready.map((p) => ({ id: p.id, name: p.name, kind: p.kind }));
      this.bubble('me', text, files);
      this.pending = [];
      this.renderFiles();
      this.stick = true;
      const el = this.bubble('ia', '');
      const body = el.querySelector('.msg__body');
      const status = document.createElement('div');
      status.className = 'msg__status';
      status.textContent = '';
      el.insertBefore(status, body);
      let acc = '';
      let id = '';
      this.abort = new AbortController();
      try {
        const res = await fetch('/api/ia/chat', { method: 'POST', credentials: 'same-origin', signal: this.abort.signal, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.api.csrf, Accept: 'text/event-stream' }, body: JSON.stringify({ message: text, conversation: this.key, attachments: ready.map((p) => p.id), web: this.web }) });
        if (!res.ok) throw new Error('falha');
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        let refs = [];
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let idx;
          while ((idx = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, idx);
            buf = buf.slice(idx + 2);
            const ev = (block.match(/^event: (.+)$/m) || [])[1];
            const raw = (block.match(/^data: (.+)$/m) || [])[1];
            if (!ev || !raw) continue;
            const data = JSON.parse(raw);
            if (ev === 'inicio') { this.key = data.conversation; this.save(CUR_KEY, this.key); this.remember(this.key, data.title); history.replaceState({}, '', '/ia?c=' + this.key); }
            else if (ev === 'estado') { status.dataset.s = data.s; if (data.s === 'web') { status.classList.add('is-web'); status.dataset.label = 'A pesquisar na web'; } }
            else if (ev === 'texto') { status.remove(); acc += data.t; Markdown.render(body, acc); this.scroll(); }
            else if (ev === 'fim') { refs = data.refs; id = data.id; }
          }
        }
        status.remove();
        this.decorate(el, { refs, id });
      } catch (e) {
        status.remove();
        if (e.name === 'AbortError') { if (!acc) body.textContent = 'Resposta interrompida.'; }
        else body.textContent = 'N\u00e3o consegui responder agora. Verifica a liga\u00e7\u00e3o e tenta outra vez.';
      }
      this.abort = null;
      this.setBusy(false);
      this.scroll();
      this.input.focus();
    }
  }

  window.ChatApp = ChatApp;
})();
