(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  class Http {
    static csrf() { const m = $('meta[name="csrf-token"]'); return m ? m.content : ''; }

    static async post(url, body) {
      const res = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-Token': Http.csrf() }, body: JSON.stringify(body || {}) });
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok || (data && data.ok === false)) {
        const e = (data && data.erro) || {};
        const err = new Error(e.mensagem || 'Nao foi possivel concluir o pedido');
        err.fields = e.campos || null;
        throw err;
      }
      return data;
    }
  }

  class Consent {
    constructor() {
      this.name = 'olho_consent';
      this.state = this.read();
      this.listeners = [];
    }

    read() {
      const m = document.cookie.match(/(?:^|; )olho_consent=([^;]*)/);
      if (!m) return null;
      const p = decodeURIComponent(m[1]).split(':');
      if (p[0] !== 'v1' || p.length !== 4) return null;
      return { prefs: p[1] === 'p1', stats: p[2] === 's1', media: p[3] === 'm1' };
    }

    save(next) {
      this.state = next;
      const value = 'v1:' + (next.prefs ? 'p1' : 'p0') + ':' + (next.stats ? 's1' : 's0') + ':' + (next.media ? 'm1' : 'm0');
      document.cookie = this.name + '=' + encodeURIComponent(value) + '; path=/; max-age=' + 180 * 86400 + '; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
      if (!next.prefs) document.cookie = 'olho_tema=; path=/; max-age=0';
      this.listeners.forEach((fn) => fn(next));
    }

    on(fn) { this.listeners.push(fn); }
    allows(kind) { return !!(this.state && this.state[kind]); }
  }

  class CookieUi {
    constructor(consent) {
      this.consent = consent;
      this.banner = $('[data-ck-banner]');
      this.modal = $('[data-ck-modal]');
      if (!this.banner || !this.modal) return;
      document.addEventListener('click', (e) => {
        const t = e.target.closest('[data-ck]');
        if (!t) return;
        e.preventDefault();
        const a = t.dataset.ck;
        if (a === 'all') this.finish({ prefs: true, stats: true, media: true });
        else if (a === 'none') this.finish({ prefs: false, stats: false, media: false });
        else if (a === 'open') this.open();
        else if (a === 'close') this.modal.hidden = true;
        else if (a === 'save') this.finish({ prefs: $('[name=prefs]', this.modal).checked, stats: $('[name=stats]', this.modal).checked, media: $('[name=media]', this.modal).checked });
      });
      if (!consent.state) this.banner.hidden = false;
    }

    open() {
      const s = this.consent.state || { prefs: false, stats: false, media: false };
      $('[name=prefs]', this.modal).checked = s.prefs;
      $('[name=stats]', this.modal).checked = s.stats;
      $('[name=media]', this.modal).checked = s.media;
      this.modal.hidden = false;
      this.banner.hidden = true;
    }

    finish(state) {
      this.consent.save(state);
      this.modal.hidden = true;
      this.banner.hidden = true;
    }
  }

  class Videos {
    constructor(consent) {
      this.consent = consent;
      consent.on(() => this.sync());
      document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-video-accept]');
        if (!b) return;
        const s = consent.state || { prefs: false, stats: false, media: false };
        consent.save({ prefs: s.prefs, stats: s.stats, media: true });
      });
      this.sync();
    }

    sync() {
      if (!this.consent.allows('media')) return;
      $$('[data-video]').forEach((box) => {
        if (box.dataset.ready) return;
        box.dataset.ready = '1';
        const gate = $('.vgate', box);
        if (gate) gate.remove();
        if (box.dataset.video === 'file') {
          const v = document.createElement('video');
          v.controls = true;
          v.preload = 'metadata';
          v.playsInline = true;
          v.setAttribute('controlslist', 'nodownload');
          v.src = box.dataset.src;
          v.addEventListener('contextmenu', (e) => e.preventDefault());
          box.appendChild(v);
        } else {
          const f = document.createElement('iframe');
          f.src = box.dataset.src;
          f.title = box.dataset.title || 'Video';
          f.loading = 'lazy';
          f.allow = 'fullscreen; picture-in-picture; encrypted-media';
          f.referrerPolicy = 'strict-origin-when-cross-origin';
          f.allowFullscreen = true;
          box.appendChild(f);
        }
      });
    }
  }

  class Beacon {
    constructor(consent) {
      this.consent = consent;
      this.sent = false;
      this.start = Date.now();
      const art = $('[data-article]');
      this.article = art ? art.dataset.article : '';
      consent.on(() => this.init());
      this.init();
    }

    send(type, extra) {
      const body = Object.assign({ type, path: location.pathname + location.search, referrer: document.referrer, articleId: this.article }, extra);
      fetch('/api/evento', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': Http.csrf() }, body: JSON.stringify(body) }).catch(() => {});
    }

    init() {
      if (this.sent || !this.consent.allows('stats') || navigator.doNotTrack === '1') return;
      this.sent = true;
      this.send(this.article ? 'view' : 'pagina');
      if (this.article) addEventListener('pagehide', () => this.send('leitura', { duration: Math.round((Date.now() - this.start) / 1000) }));
    }
  }

  class Shell {
    constructor() {
      this.drawer = $('[data-drawer]');
      this.search = $('[data-searchbar]');
      document.addEventListener('click', (e) => {
        const t = e.target.closest('[data-act]');
        if (t) this.act(t, e);
        const l = e.target.closest('[data-lang]');
        if (l) { document.cookie = 'olho_lang=' + l.dataset.lang + '; path=/; max-age=' + 365 * 86400 + '; samesite=lax'; location.reload(); }
      });
      document.addEventListener('contextmenu', (e) => { if (e.target.closest('img,video')) e.preventDefault(); });
      document.addEventListener('dragstart', (e) => { if (e.target.closest('img')) e.preventDefault(); });
      addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (this.drawer) this.drawer.hidden = true; if (this.search) this.search.hidden = true; } });
      $$('[data-form]').forEach((f) => f.addEventListener('submit', (e) => this.submit(e, f)));
      $$('[data-eye]').forEach((b) => b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; }));
    }

    act(t, e) {
      const a = t.dataset.act;
      if (a === 'menu' && this.drawer) { this.drawer.hidden = !this.drawer.hidden; }
      else if (a === 'search' && this.search) { this.search.hidden = !this.search.hidden; if (!this.search.hidden) $('input', this.search).focus(); }
      else if (a === 'copy') { e.preventDefault(); navigator.clipboard && navigator.clipboard.writeText(location.href.split('#')[0]).then(() => { t.classList.add('on'); }); }
      else if (a === 'share' && navigator.share) { e.preventDefault(); navigator.share({ title: document.title, url: location.href }).catch(() => {}); }
    }

    async submit(e, form) {
      e.preventDefault();
      const err = $('[data-error]', form);
      const ok = $('[data-ok]', form);
      if (err) err.hidden = true;
      if (ok) ok.hidden = true;
      const btn = $('[type=submit]', form);
      const d = {};
      new FormData(form).forEach((v, k) => { d[k] = v; });
      btn.disabled = true;
      try {
        if (form.dataset.form === 'login') {
          await Http.post('/api/auth/entrar', { identifier: d.identifier, password: d.password });
          const n = new URLSearchParams(location.search).get('next');
          location.href = n && n.startsWith('/') && !n.startsWith('//') ? n : '/admin';
        } else if (form.dataset.form === 'newsletter') {
          await Http.post('/api/newsletter/subscrever', { name: d.name || '', email: d.email, topics: [], consent: d.consent === 'on' });
          if (ok) ok.hidden = false;
          form.reset();
        }
      } catch (x) {
        if (err) { err.textContent = x.fields ? Object.values(x.fields).join(' ') : x.message; err.hidden = false; }
      } finally { btn.disabled = false; }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const consent = new Consent();
    new CookieUi(consent);
    new Shell();
    new Videos(consent);
    new Beacon(consent);
  });
})();
