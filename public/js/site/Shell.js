(function () {
  class Shell {
    constructor() {
      this.root = document.body;
    }

    init() {
      this.decorate();
      this.root.addEventListener('click', (e) => this.click(e));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.closeMenus(); });
      document.addEventListener('click', (e) => { if (!e.target.closest('.menu-wrap')) this.closeMenus(); });
    }

    decorate() {
      document.querySelectorAll('[data-bg]').forEach((el) => { el.style.background = el.dataset.bg; });
      document.querySelectorAll('.avatar:not([data-ini])').forEach((el) => {
        if (el.textContent.trim().length > 2) { el.dataset.ini = '1'; el.textContent = el.textContent.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase(); }
      });
    }

    closeMenus() {
      document.querySelectorAll('[data-menu]').forEach((m) => { m.hidden = true; });
    }

    toggle(name) {
      const menu = document.querySelector('[data-menu="' + name + '"]');
      if (!menu) return;
      const open = menu.hidden;
      this.closeMenus();
      menu.hidden = !open;
    }

    async click(e) {
      const lang = e.target.closest('[data-lang]');
      if (lang) {
        if (this.root.dataset.logged === '1') { try { await window.api.patch('/api/conta', { language: lang.dataset.lang }); } catch (err) { /* ignorado */ } }
        const url = new URL(location.href);
        url.searchParams.set('lang', lang.dataset.lang);
        location.href = url.toString();
        return;
      }
      const act = e.target.closest('[data-action]');
      if (!act) return;
      const name = act.dataset.action;
      if (name === 'menu') { const d = document.querySelector('[data-drawer]'); d.hidden = !d.hidden; }
      else if (name === 'lang') this.toggle('lang');
      else if (name === 'notifications') { this.toggle('notifications'); window.dispatchEvent(new Event('olho:notes')); }
      else if (name === 'theme') window.theme.next();
      else if (name === 'chat') window.dispatchEvent(new Event('olho:chat'));
      else if (name === 'logout') { await window.api.post('/api/auth/sair'); location.href = '/'; }
    }
  }

  window.Shell = Shell;
})();
