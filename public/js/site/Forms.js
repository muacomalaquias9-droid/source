(function () {
  class Forms {
    constructor() {
      this.handlers = { login: (d) => this.login(d), register: (d) => this.register(d), newsletter: (d) => this.newsletter(d) };
    }

    data(form) {
      const out = {};
      new FormData(form).forEach((v, k) => { if (out[k] === undefined) out[k] = v; else out[k] = [].concat(out[k], v); });
      return out;
    }

    showError(form, err) {
      const box = form.querySelector('[data-error]');
      if (!box) { window.toast.error(err.message); return; }
      const fields = err.fields ? Object.values(err.fields).join(' ') : '';
      box.textContent = fields || err.message;
      box.hidden = false;
    }

    next() {
      const n = new URLSearchParams(location.search).get('next');
      return n && n.startsWith('/') && !n.startsWith('//') ? n : '/app';
    }

    async login(d) {
      await window.api.post('/api/auth/entrar', { identifier: d.identifier, password: d.password });
      location.href = this.next();
    }

    async register(d) {
      await window.api.post('/api/auth/registar', { name: d.name, username: d.username, email: d.email, password: d.password });
      location.href = '/app';
    }

    async newsletter(d) {
      const topics = d.topics === undefined ? [] : [].concat(d.topics);
      await window.api.post('/api/newsletter/subscrever', { name: d.name, email: d.email, topics, consent: d.consent === 'on' });
      const ok = document.querySelector('[data-ok]');
      if (ok) ok.hidden = false;
    }

    level(v) {
      let n = 0;
      if (v.length >= 12) n++;
      if (/[a-z]/.test(v) && /[A-Z]/.test(v)) n++;
      if (/\d/.test(v)) n++;
      if (/[^A-Za-z0-9]/.test(v)) n++;
      return v ? n : 0;
    }

    extras() {
      document.querySelectorAll('[data-toggle-pass]').forEach((b) => {
        if (b.dataset.on) return;
        b.dataset.on = '1';
        b.addEventListener('click', () => {
          const i = b.closest('.field').querySelector('input');
          i.type = i.type === 'password' ? 'text' : 'password';
        });
      });
      document.querySelectorAll('form[data-form="register"]').forEach((f) => {
        const pw = f.querySelector('input[name=password]');
        const m = f.querySelector('.meter');
        if (pw && m && !pw.dataset.on) { pw.dataset.on = '1'; pw.addEventListener('input', () => { m.dataset.level = this.level(pw.value); }); }
      });
    }

    init() {
      this.extras();
      document.querySelectorAll('form[data-form]').forEach((form) => {
        const fn = this.handlers[form.dataset.form];
        if (!fn || form.dataset.bound) return;
        form.dataset.bound = '1';
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const box = form.querySelector('[data-error]');
          if (box) box.hidden = true;
          const btn = form.querySelector('button[type=submit]');
          if (btn) btn.disabled = true;
          try { await fn(this.data(form)); } catch (err) { this.showError(form, err); }
          if (btn) btn.disabled = false;
        });
      });
    }
  }

  window.Forms = Forms;
})();
