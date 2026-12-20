(function () {
  class Account {
    constructor(root) {
      this.root = root;
    }

    form(name) { return this.root.querySelector('form[data-form="' + name + '"]'); }

    fail(form, e) {
      const box = form.querySelector('[data-error]');
      box.textContent = e.fields ? Object.values(e.fields).join(' ') : e.message;
      box.hidden = false;
    }

    bind(name, build, done) {
      const form = this.form(name);
      if (!form) return;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        form.querySelector('[data-error]').hidden = true;
        try { await build(form); window.toast.ok(window.i18n.t('common.saved', 'OK')); if (done) done(form); } catch (err) { this.fail(form, err); }
      });
    }

    async sessions() {
      const list = this.root.querySelector('[data-sessions]');
      const data = await window.api.get('/api/conta/sessoes');
      list.textContent = '';
      data.sessions.forEach((s) => {
        const li = document.createElement('li');
        const span = document.createElement('span');
        span.textContent = (s.device || '') + ' \u00b7 ' + (s.ip || '') + ' \u00b7 ' + new Date(s.createdAt).toLocaleDateString();
        li.appendChild(span);
        if (s.current) { const t = document.createElement('span'); t.className = 'badge'; t.textContent = 'atual'; li.appendChild(t); }
        else {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn btn--ghost btn--sm';
          b.textContent = window.i18n.t('account.revoke', 'Revogar');
          b.addEventListener('click', async () => { await window.api.del('/api/conta/sessoes/' + s.id); this.sessions(); });
          li.appendChild(b);
        }
        list.appendChild(li);
      });
    }

    init() {
      this.bind('profile', (f) => window.api.patch('/api/conta', { name: f.name.value, headline: f.headline.value, bio: f.bio.value, prefs: { perfilPublico: f.publicProfile.checked } }));
      this.bind('prefs', async (f) => { await window.api.patch('/api/conta', { language: f.lang.value, theme: f.theme.value }); }, (f) => { const u = new URL(location.href); u.searchParams.set('lang', f.lang.value); location.href = u.toString(); });
      this.bind('password', async (f) => { await window.api.post('/api/conta/senha', { current: f.current.value, next: f.next.value }); f.reset(); });
      const theme = this.form('prefs');
      if (theme) theme.theme.value = window.theme.current;
      this.sessions().catch(() => {});
    }
  }

  window.Account = Account;
})();
