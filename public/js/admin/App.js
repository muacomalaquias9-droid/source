(function () {
  const h = window.h;
  const ROUTES = [
    { path: 'painel', url: '/cordenacao', view: 'DashboardView', label: 'Painel', icon: 'painel', perm: null },
    { group: 'Redacao' },
    { path: 'artigos', url: '/cordenacao/artigos', view: 'ArticlesView', label: 'Artigos', icon: 'documento', perm: 'redacao.ver' },
    { path: 'equipa', url: '/cordenacao/equipa', view: 'TeamView', label: 'Equipa', icon: 'utilizador', perm: 'utilizadores.gerir' },
    { path: 'ia', url: '/cordenacao/ia', view: 'AiView', label: 'O OLHO IA', icon: 'chip', perm: 'ia.ver' },
    { path: 'api', url: '/cordenacao/api', view: 'ApiView', label: 'API do modelo', icon: 'chip', perm: 'definicoes.gerir' },
    { path: 'fontes', url: '/cordenacao/fontes', view: 'SourcesView', label: 'Fontes', icon: 'antena', perm: 'fontes.ver' },
    { path: 'newsletter', url: '/cordenacao/newsletter', view: 'NewsletterView', label: 'Newsletter', icon: 'correio', perm: 'newsletter.ver' },
    { path: 'media', url: '/cordenacao/media', view: 'MediaView', label: 'Media', icon: 'imagem', perm: 'media.gerir' },
    { group: 'Gestao' },
    { path: 'analytics', url: '/cordenacao/analytics', view: 'AnalyticsView', label: 'Analytics', icon: 'grafico', perm: 'analytics.ver' },
    { path: 'categorias', url: '/cordenacao/categorias', view: 'CategoriesView', label: 'Seccoes', icon: 'etiqueta', perm: 'categorias.gerir' },
    { path: 'idiomas', url: '/cordenacao/idiomas', view: 'LanguagesView', label: 'Idiomas', icon: 'globo', perm: 'definicoes.gerir' },
    { path: 'definicoes', url: '/cordenacao/definicoes', view: 'SettingsView', label: 'Definicoes', icon: 'engrenagem', perm: 'definicoes.gerir' },
    { path: 'backups', url: '/cordenacao/backups', view: 'BackupsView', label: 'Copias', icon: 'disco', perm: 'backups.gerir' },
    { path: 'auditoria', url: '/cordenacao/auditoria', view: 'AuditView', label: 'Auditoria', icon: 'registo', perm: 'auditoria.ver' }
  ];

  class App {
    constructor() {
      this.modal = new window.Modal();
      this.view = document.querySelector('[data-view]');
      this.nav = document.querySelector('[data-nav]');
      this.titleEl = document.querySelector('[data-title]');
      this.permissions = [];
      this.current = null;
    }

    can(p) { return !p || this.permissions.includes('*') || this.permissions.includes(p); }

    buildNav() {
      window.Dom.clear(this.nav);
      ROUTES.forEach((r) => {
        if (r.group) { this.nav.appendChild(h('div', { class: 'side__group', text: r.group })); return; }
        if (!this.can(r.perm)) return;
        this.nav.appendChild(h('a', { class: 'side__link', href: r.url, 'data-link': true, 'data-path': r.path }, window.Dom.icon(r.icon), r.label));
      });
    }

    resolve(pathname) {
      const parts = pathname.replace(/^\/cordenacao\/?/, '').split('/').filter(Boolean);
      if (!parts.length) return { route: ROUTES[0], params: [] };
      if (parts[0] === 'artigos' && parts[1]) return { route: { path: 'artigos', view: 'EditorView', label: 'Artigo', perm: 'artigos.escrever' }, params: [parts[1]] };
      const route = ROUTES.find((r) => r.path === parts[0]);
      return { route: route || ROUTES[0], params: parts.slice(1) };
    }

    async go(url, push) {
      if (push !== false) history.pushState({}, '', url);
      const { route, params } = this.resolve(location.pathname);
      document.querySelectorAll('.side__link').forEach((a) => a.classList.toggle('is-on', a.dataset.path === route.path));
      document.querySelector('[data-side]').classList.remove('is-open');
      if (!this.can(route.perm)) { window.Dom.clear(this.view).appendChild(h('div', { class: 'box' }, h('p', { text: 'Sem permissao para esta area.' }))); return; }
      const view = new window[route.view](this);
      this.titleEl.textContent = view.title || route.label;
      document.title = (view.title || route.label) + ' | O OLHO';
      this.current = view;
      await view.mount(this.view, params);
    }

    async start() {
      const info = await window.api.get('/api/admin/painel');
      this.permissions = info.permissions;
      this.buildNav();
      document.addEventListener('click', (e) => {
        const link = e.target.closest('a[data-link]');
        if (link && link.origin === location.origin) { e.preventDefault(); this.go(link.pathname); }
        const act = e.target.closest('[data-action]');
        if (act && act.dataset.action === 'theme') window.theme.next();
        if (act && act.dataset.action === 'side') document.querySelector('[data-side]').classList.toggle('is-open');
      });
      addEventListener('popstate', () => this.go(location.pathname, false));
      window.realtime.on('notificacao', (n) => window.toast.show(n.title));
      window.realtime.start();
      document.querySelectorAll('[data-bg]').forEach((el) => { el.style.background = el.dataset.bg; });
      document.querySelectorAll('.avatar').forEach((el) => { el.textContent = el.textContent.trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase(); });
      await this.go(location.pathname, false);
    }
  }

  document.addEventListener('DOMContentLoaded', () => { window.theme.init(); new App().start().catch((e) => { document.querySelector('[data-view]').textContent = e.message; }); });
})();
