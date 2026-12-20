(function () {
  class Theme {
    constructor() {
      this.order = ['auto', 'escuro', 'claro'];
      this.current = document.documentElement.dataset.theme || 'auto';
    }

    apply(value) {
      this.current = value;
      document.documentElement.dataset.theme = value;
    }

    async next() {
      const value = this.order[(this.order.indexOf(this.current) + 1) % this.order.length];
      this.apply(value);
      try { localStorage.setItem('olho_tema', value); } catch (e) { /* sem armazenamento */ }
      if (document.body.dataset.logged === '1' || document.body.classList.contains('adm')) {
        try { await window.api.patch('/api/conta', { theme: value }); } catch (e) { /* ignorado */ }
      }
    }

    init() {
      if (document.body.dataset.logged !== '1' && !document.body.classList.contains('adm')) {
        try { const v = localStorage.getItem('olho_tema'); if (v && this.order.includes(v)) this.apply(v); } catch (e) { /* ignorado */ }
      }
    }
  }

  window.theme = new Theme();
})();
