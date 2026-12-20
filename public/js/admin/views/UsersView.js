(function () {
  const h = window.h;

  class UsersView extends window.BaseView {
    get title() { return 'Utilizadores'; }

    async render(root) {
      const d = await this.api.get('/api/admin/utilizadores');
      const create = [{ name: 'name', label: 'Nome' }, { name: 'username', label: 'Utilizador' }, { name: 'email', label: 'E-mail', type: 'email' }, { name: 'password', label: 'Palavra-passe (12+ com maiusc., minusc., numero e simbolo)', type: 'password' }, { name: 'role', label: 'Funcao', type: 'select', options: [['jornalista', 'jornalista'], ['editor', 'editor'], ['admin', 'admin']] }];
      root.appendChild(h('div', { class: 'bar' }, this.button('Novo membro da equipa', () => this.dialog('Novo membro', create, {}, (v) => this.api.post('/api/admin/utilizadores', v)))));
      root.appendChild(this.box('', this.table([{ label: 'Nome', render: (r) => h('a', { href: '/perfil=?' + r.publicId, target: '_blank', text: r.name }) }, { label: 'Utilizador', key: 'username' }, { label: 'E-mail', key: 'email' }, { label: 'Funcao', render: (r) => this.pill(r.role) }, { label: 'Estado', render: (r) => this.pill(r.status, r.status === 'ativo' ? 'ok' : 'er') }, { label: 'Ultimo acesso', render: (r) => window.Dom.date(r.lastLoginAt) },
        { label: '', render: (r) => this.button('Editar', () => this.dialog('Editar utilizador', [{ name: 'role', label: 'Funcao', type: 'select', options: ['leitor', 'jornalista', 'editor', 'admin'].map((x) => [x, x]) }, { name: 'status', label: 'Estado', type: 'select', options: [['ativo', 'ativo'], ['suspenso', 'suspenso']] }], r, (v) => this.api.patch('/api/admin/utilizadores/' + r.id, v)), 'ghost') }], d.items)));
    }
  }

  window.UsersView = UsersView;
})();
