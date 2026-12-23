(function () {
  const $ = (s, r) => (r || document).querySelector(s);

  class DeviceLock {
    constructor() {
      this.key = 'olho_t';
      this.limit = 3;
      this.duration = 60000;
    }

    read() {
      let a = null;
      let b = null;
      try { a = JSON.parse(localStorage.getItem(this.key) || 'null'); } catch (e) { a = null; }
      const m = document.cookie.match(/(?:^|; )olho_t=([^;]*)/);
      if (m) { try { b = JSON.parse(decodeURIComponent(m[1])); } catch (e) { b = null; } }
      const items = [a, b].filter((x) => x && typeof x === 'object');
      return { n: Math.max(0, ...items.map((x) => Number(x.n) || 0)), until: Math.max(0, ...items.map((x) => Number(x.until) || 0)) };
    }

    write(state) {
      const raw = JSON.stringify(state);
      try { localStorage.setItem(this.key, raw); } catch (e) { /* sem armazenamento */ }
      document.cookie = 'olho_t=' + encodeURIComponent(raw) + '; path=/; max-age=86400; SameSite=Strict' + (location.protocol === 'https:' ? '; Secure' : '');
    }

    remaining() {
      const s = this.read();
      if (s.until && s.until > Date.now()) return s.until - Date.now();
      if (s.until) this.write({ n: 0, until: 0 });
      return 0;
    }

    fail() {
      const s = this.read();
      const n = s.n + 1;
      if (n >= this.limit) { this.write({ n: 0, until: Date.now() + this.duration }); return true; }
      this.write({ n, until: 0 });
      return false;
    }

    clear() { this.write({ n: 0, until: 0 }); }

    attemptsLeft() { return Math.max(0, this.limit - this.read().n); }
  }

  class Overlay {
    constructor(lock) {
      this.lock = lock;
      this.el = null;
      this.timer = null;
    }

    show() {
      if (this.el) return;
      const el = document.createElement('div');
      el.className = 'guard';
      el.setAttribute('role', 'alertdialog');
      el.setAttribute('aria-live', 'assertive');
      el.innerHTML = '<div class="guard__box"><span class="guard__ico" aria-hidden="true">!</span><h2>Alerta de seguran\u00e7a</h2><p>Foram detetadas <b>3 tentativas de entrada falhadas</b> neste dispositivo. Por precau\u00e7\u00e3o, o acesso foi bloqueado e a tentativa ficou registada.</p><p class="guard__t" data-count>01:00</p><p class="guard__s">O bloqueio termina sozinho. Atualizar ou sair da p\u00e1gina n\u00e3o o remove.</p></div>';
      document.body.appendChild(el);
      document.documentElement.classList.add('guard-on');
      this.el = el;
      this.tick();
      this.timer = setInterval(() => this.tick(), 250);
    }

    tick() {
      const left = this.lock.remaining();
      if (left <= 0) { this.hide(); return; }
      const s = Math.ceil(left / 1000);
      const c = this.el && $('[data-count]', this.el);
      if (c) c.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    }

    hide() {
      clearInterval(this.timer);
      if (this.el) this.el.remove();
      this.el = null;
      document.documentElement.classList.remove('guard-on');
      const err = $('[data-error]');
      if (err) err.hidden = true;
    }
  }

  class LoginPage {
    constructor() {
      this.form = $('[data-form="login"]');
      this.lock = new DeviceLock();
      this.overlay = new Overlay(this.lock);
    }

    csrf() { const m = $('meta[name="csrf-token"]'); return m ? m.content : ''; }

    async post(body) {
      const res = await fetch('/api/auth/entrar', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-Token': this.csrf() }, body: JSON.stringify(body) });
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok || (data && data.ok === false)) {
        const err = new Error(((data && data.erro) || {}).mensagem || 'Nao foi possivel concluir o pedido');
        err.status = res.status;
        throw err;
      }
      return data;
    }

    start() {
      if (!this.form) return;
      if (this.lock.remaining() > 0) this.overlay.show();
      const eye = $('[data-eye]', this.form);
      if (eye) eye.addEventListener('click', () => { const i = $('input[name=password]', this.form); i.type = i.type === 'password' ? 'text' : 'password'; });
      this.form.addEventListener('submit', (e) => this.submit(e));
    }

    async submit(e) {
      e.preventDefault();
      const err = $('[data-error]', this.form);
      const btn = $('[type=submit]', this.form);
      if (this.lock.remaining() > 0) { this.overlay.show(); return; }
      err.hidden = true;
      btn.disabled = true;
      const d = new FormData(this.form);
      try {
        await this.post({ identifier: d.get('identifier'), password: d.get('password') });
        this.lock.clear();
        location.replace('/cordenacao');
      } catch (x) {
        if (x.status === 401 || x.status === 403 || x.status === 429) {
          if (this.lock.fail()) { this.form.reset(); this.overlay.show(); }
          else { err.textContent = 'Credenciais inv\u00e1lidas. Restam ' + this.lock.attemptsLeft() + ' tentativa(s) antes do bloqueio.'; err.hidden = false; }
        } else { err.textContent = x.message; err.hidden = false; }
      } finally { btn.disabled = false; }
    }
  }

  new LoginPage().start();
})();
