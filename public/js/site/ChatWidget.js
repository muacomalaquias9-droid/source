(function () {
  class ChatWidget {
    constructor(root) {
      this.root = root;
      this.log = root.querySelector('[data-chat-log]');
      this.form = root.querySelector('[data-chat-form]');
      this.input = this.form.querySelector('input');
      this.conversation = '';
      try { this.conversation = sessionStorage.getItem('olho_conv') || ''; } catch (e) { /* ignorado */ }
      this.busy = false;
      this.form.addEventListener('submit', (e) => { e.preventDefault(); this.send(); });
      window.addEventListener('olho:chat', () => this.toggle());
    }

    toggle() {
      this.root.hidden = !this.root.hidden;
      if (!this.root.hidden) this.input.focus();
    }

    bubble(kind, text) {
      const el = document.createElement('div');
      el.className = 'msg msg--' + kind;
      const p = document.createElement('p');
      p.textContent = text;
      el.appendChild(p);
      this.log.appendChild(el);
      this.log.scrollTop = this.log.scrollHeight;
      return el;
    }

    async send() {
      const text = this.input.value.trim();
      if (!text || this.busy) return;
      this.busy = true;
      this.input.value = '';
      this.bubble('me', text);
      const el = this.bubble('ia', '');
      const p = el.querySelector('p');
      p.classList.add('typing');
      let msgId = '';
      try {
        const res = await fetch('/api/ia/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.api.csrf, Accept: 'text/event-stream' }, body: JSON.stringify({ message: text, conversation: this.conversation }) });
        if (!res.ok) throw new Error('falha');
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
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
            if (ev === 'inicio') { this.conversation = data.conversation; msgId = data.id; try { sessionStorage.setItem('olho_conv', data.conversation); } catch (e) { /* ignorado */ } }
            else if (ev === 'texto') { p.classList.remove('typing'); p.textContent += data.t; this.log.scrollTop = this.log.scrollHeight; }
            else if (ev === 'fim') this.finish(el, data, msgId);
          }
        }
      } catch (e) {
        p.classList.remove('typing');
        p.textContent = window.i18n.t('common.error', 'Erro');
      }
      this.busy = false;
    }

    finish(el, data, id) {
      if (data.refs && data.refs.length) {
        const box = document.createElement('div');
        box.className = 'msg__refs';
        data.refs.slice(0, 4).forEach((r) => {
          if (!r || !r.url || !String(r.url).startsWith('/')) return;
          const a = document.createElement('a');
          a.href = r.url;
          a.textContent = r.title || r.url;
          box.appendChild(a);
        });
        el.appendChild(box);
      }
      const fb = document.createElement('div');
      fb.className = 'msg__fb';
      [['+', 1], ['-', -1]].forEach(([label, value]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label === '+' ? '\u25B2' : '\u25BC';
        b.addEventListener('click', async () => { try { await window.api.post('/api/ia/feedback', { id, value }); fb.remove(); } catch (e) { /* ignorado */ } });
        fb.appendChild(b);
      });
      el.appendChild(fb);
    }
  }

  window.ChatWidget = ChatWidget;
})();
