(function () {
  class Beacon {
    constructor() {
      this.start = Date.now();
      this.article = (document.querySelector('[data-article]') || {}).dataset;
    }

    send(type, extra) {
      const body = Object.assign({ type, path: location.pathname + location.search, referrer: document.referrer, articleId: this.article ? this.article.article : '' }, extra);
      try {
        const q = new URLSearchParams(location.search);
        if (q.get('origem') === 'newsletter') body.utm = 'newsletter';
      } catch (e) { /* ignorado */ }
      fetch('/api/evento', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.api.csrf }, body: JSON.stringify(body) }).catch(() => {});
    }

    init() {
      if (navigator.doNotTrack === '1') return;
      this.send(this.article && this.article.article ? 'view' : 'pagina');
      if (this.article && this.article.article) {
        addEventListener('pagehide', () => this.send('leitura', { duration: Math.round((Date.now() - this.start) / 1000) }));
      }
    }
  }

  window.Beacon = Beacon;
})();
