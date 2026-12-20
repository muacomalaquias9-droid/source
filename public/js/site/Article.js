(function () {
  class Article {
    constructor(root) {
      this.root = root;
      this.bar = root.querySelector('[data-progress]');
    }

    init() {
      const prose = this.root.querySelector('[data-prose]');
      const onScroll = () => {
        const r = prose.getBoundingClientRect();
        const total = r.height - window.innerHeight * 0.5;
        const done = Math.min(Math.max(-r.top / Math.max(total, 1), 0), 1);
        this.bar.style.width = (done * 100).toFixed(1) + '%';
      };
      addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      const copy = this.root.querySelector('[data-copy]');
      if (copy) copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(location.href); window.toast.ok(window.i18n.t('common.copied', 'OK')); } catch (e) { window.toast.error('Erro'); }
      });
    }
  }

  window.Article = Article;
})();
