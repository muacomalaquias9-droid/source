(function () {
  const SKIP = /^\/(ia|api|cordenacao|media|t|ilustracao|img|css|js|fontes|icones)(\/|$)|\.(xml|txt|json|svg|png|jpg|webp|pdf)$/;

  class Nav {
    constructor() {
      this.cache = new Map();
      this.ttl = 45000;
      this.bar = document.querySelector('[data-navbar]');
      this.token = 0;
      this.scroll = new Map();
    }

    eligible(a, e) {
      if (!a || a.target || a.hasAttribute('download') || a.dataset.noNav !== undefined) return null;
      if (e && (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return null;
      let url;
      try { url = new URL(a.href, location.href); } catch (x) { return null; }
      if (url.origin !== location.origin || SKIP.test(url.pathname)) return null;
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return null;
      return url;
    }

    fetchPage(url) {
      const key = url.pathname + url.search;
      const hit = this.cache.get(key);
      if (hit && Date.now() - hit.at < this.ttl) return hit.p;
      const p = fetch(key, { credentials: 'same-origin', headers: { 'X-Olho-Nav': '1' } }).then(async (r) => {
        const type = r.headers.get('content-type') || '';
        if (!type.includes('text/html')) throw new Error('nav');
        return { status: r.status, url: r.url, html: await r.text() };
      });
      this.cache.set(key, { at: Date.now(), p });
      p.catch(() => this.cache.delete(key));
      return p;
    }

    progress(v) {
      if (!this.bar) return;
      this.bar.classList.add('is-on');
      this.bar.style.width = v + '%';
    }

    done() {
      if (!this.bar) return;
      this.bar.style.width = '100%';
      setTimeout(() => { this.bar.classList.remove('is-on'); this.bar.style.width = '0'; }, 220);
    }

    async go(url, push, restore) {
      const id = ++this.token;
      const main = document.querySelector('.main');
      if (main) main.classList.add('is-loading');
      this.progress(25);
      const grow = setInterval(() => this.progress(Math.min(85, parseFloat(this.bar.style.width) + 9)), 120);
      let res;
      try { res = await this.fetchPage(url); } catch (e) { clearInterval(grow); location.href = url.href; return; }
      clearInterval(grow);
      if (id !== this.token) return;
      const doc = new DOMParser().parseFromString(res.html, 'text/html');
      const next = doc.body;
      const nm = doc.querySelector('.main');
      if (!nm || !main || next.dataset.layout !== document.body.dataset.layout) { location.href = url.href; return; }
      this.scroll.set(location.pathname + location.search, scrollY);
      if (push) history.pushState({}, '', res.url);
      document.title = doc.title;
      const csrf = doc.querySelector('meta[name="csrf-token"]');
      if (csrf) window.api.setCsrf ? window.api.setCsrf(csrf.content) : (window.api.csrf = csrf.content);
      document.body.dataset.path = next.dataset.path || '';
      main.replaceChildren(...Array.from(nm.childNodes).map((n) => document.importNode(n, true)));
      main.classList.remove('is-loading');
      this.sync();
      this.reset(restore ? this.scroll.get(location.pathname + location.search) || 0 : 0, url.hash);
      document.querySelectorAll('[data-menu]').forEach((m) => { m.hidden = true; });
      document.body.classList.remove('drawer-open');
      if (window.olhoPage) window.olhoPage();
      this.done();
    }

    reset(y, hash) {
      if (hash) { const t = document.getElementById(decodeURIComponent(hash.slice(1))); if (t) { t.scrollIntoView(); return; } }
      scrollTo(0, y);
    }

    sync() {
      const path = location.pathname + location.search;
      document.querySelectorAll('.chips .chip, .bottomnav a').forEach((a) => {
        let href;
        try { const u = new URL(a.getAttribute('href') || '', location.href); href = u.pathname + u.search; } catch (e) { return; }
        const base = href.split('?')[0];
        const on = href === path || (base !== '/app' && base !== '/' && location.pathname.startsWith(base)) || (href === '/app' && path === '/app');
        a.classList.toggle('is-on', on);
      });
      window.Lens.refresh();
    }

    init() {
      if (!window.fetch || !window.DOMParser || ['auth', 'chat'].includes(document.body.dataset.layout)) return;
      document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href]');
        const url = this.eligible(a, e);
        if (!url) return;
        e.preventDefault();
        this.go(url, true, false);
      });
      const warm = (e) => {
        const a = e.target.closest && e.target.closest('a[href]');
        const url = this.eligible(a, null);
        if (url && url.pathname + url.search !== location.pathname + location.search) this.fetchPage(url).catch(() => {});
      };
      document.addEventListener('mouseover', warm, { passive: true });
      document.addEventListener('touchstart', warm, { passive: true });
      addEventListener('popstate', () => this.go(new URL(location.href), false, true));
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    }
  }

  window.Nav = Nav;
})();
