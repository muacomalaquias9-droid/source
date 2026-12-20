(function () {
  const first = !sessionStorage.getItem('olho.visto');

  function hideSplash() {
    const s = document.querySelector('[data-splash]');
    if (!s) return;
    const min = first ? 900 : 0;
    const wait = Math.max(0, min - performance.now());
    setTimeout(() => {
      s.classList.add('is-out');
      setTimeout(() => s.remove(), 500);
    }, wait);
    try { sessionStorage.setItem('olho.visto', '1'); } catch (e) { /* ignorado */ }
  }

  window.olhoPage = function () {
    if (window.shell) window.shell.decorate();
    new window.Forms().init();
    const article = document.querySelector('[data-article]');
    if (article) {
      new window.Article(article).init();
      const c = document.querySelector('[data-comments]');
      if (c) new window.Comments(c, article.dataset.article).start();
    }
    const account = document.querySelector('[data-account]');
    if (account) new window.Account(account).init();
    new window.Feed().init();
    new window.Beacon().init();
  };

  const boot = async () => {
    window.theme.init();
    window.shell = new window.Shell();
    window.shell.init();
    document.querySelectorAll('[data-suggest]').forEach((f) => new window.Search(f));
    window.Lens.mount();
    new window.Nav().init();
    const app = document.querySelector('[data-chatapp]');
    if (app) new window.ChatApp(app).init();
    window.olhoPage();
    window.realtime.start();
    hideSplash();
    window.i18n.load().catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
