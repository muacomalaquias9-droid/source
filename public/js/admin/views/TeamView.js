(function () {
  const h = window.h;
  const ROLE = { admin: 'Administrador', moderador: 'Moderador' };

  class TeamView extends window.BaseView {
    get title() { return 'Equipa'; }

    async render(root) {
      const d = await this.api.get('/api/admin/utilizadores');
      const me = this.app.me || {};
      const email = h('input', { type: 'email', name: 'email', placeholder: 'email@exemplo.com', autocomplete: 'off', required: true });
      const name = h('input', { name: 'name', placeholder: 'Nome (opcional)', maxlength: 80 });
      const pass = h('input', { type: 'password', name: 'password', placeholder: 'Palavra-passe (m\u00edn. 12 caracteres)', autocomplete: 'new-password', required: true });
      const role = h('select', { name: 'role' }, h('option', { value: 'moderador' }, 'Moderador (escreve e publica not\u00edcias)'), h('option', { value: 'admin' }, 'Administrador (acesso total)'));
      const err = h('p', { class: 'form-error', hidden: true });
      const gen = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#$%'; const a = new Uint32Array(16); crypto.getRandomValues(a); pass.value = Array.from(a, (n) => c[n % c.length]).join(''); pass.type = 'text'; };
      const form = h('form', { class: 'invite', onsubmit: async (e) => {
        e.preventDefault(); err.hidden = true;
        try { await this.api.post('/api/admin/utilizadores', { email: email.value, name: name.value, password: pass.value, role: role.value }); window.toast.ok('Acesso criado. Envie o email e a palavra-passe ao colaborador por um canal seguro.'); this.refresh(); } catch (x) { err.textContent = x.fields ? Object.values(x.fields).join(' | ') : x.message; err.hidden = false; }
      } }, h('label', {}, 'Email', email), h('label', {}, 'Nome', name), h('label', {}, 'Palavra-passe', pass), h('label', {}, 'Fun\u00e7\u00e3o', role), h('div', { class: 'bar' }, h('button', { class: 'btn', type: 'submit' }, 'Criar acesso'), h('button', { class: 'btn btn--ghost', type: 'button', onclick: gen }, 'Gerar palavra-passe')), err);
      root.appendChild(this.box('Convidar colaborador', h('p', { class: 'hint', text: 'Cada pessoa entra com o seu pr\u00f3prio email e palavra-passe, em /cordenacao. As palavras-passe s\u00e3o guardadas cifradas e n\u00e3o podem ser lidas por ningu\u00e9m.' }), form));
      root.appendChild(this.box('Membros da equipa', this.table([
        { label: 'Nome', render: (r) => h('span', {}, h('b', { text: r.name }), h('br'), h('small', { class: 'hint', text: r.email })) },
        { label: 'Fun\u00e7\u00e3o', render: (r) => this.pill(ROLE[r.role] || r.role, r.role === 'admin' ? 'ok' : '') },
        { label: 'Estado', render: (r) => this.pill(r.status, r.status === 'ativo' ? 'ok' : 'er') },
        { label: '\u00daltimo acesso', render: (r) => window.Dom.date(r.lastLoginAt) },
        { label: 'Artigos', key: 'articles' },
        { label: '', render: (r) => h('span', { class: 'bar' },
          h('button', { class: 'linklike', type: 'button', onclick: () => this.toggle(r) }, r.status === 'ativo' ? 'Suspender' : 'Reativar'),
          h('button', { class: 'linklike', type: 'button', onclick: () => this.setRole(r) }, r.role === 'admin' ? 'Tornar moderador' : 'Tornar administrador'),
          h('button', { class: 'linklike', type: 'button', onclick: () => this.reset(r) }, 'Nova senha'),
          h('button', { class: 'linklike', type: 'button', onclick: () => this.drop(r) }, 'Remover')) }
      ], d.items)));
    }

    async run(fn) { try { await fn(); this.refresh(); } catch (e) { window.toast.error(e.message); } }

    toggle(r) { return this.run(() => this.api.patch('/api/admin/utilizadores/' + r.id, { status: r.status === 'ativo' ? 'suspenso' : 'ativo' })); }

    setRole(r) { if (!confirm('Alterar a fun\u00e7\u00e3o de ' + r.name + '?')) return; return this.run(() => this.api.patch('/api/admin/utilizadores/' + r.id, { role: r.role === 'admin' ? 'moderador' : 'admin' })); }

    reset(r) { const p = prompt('Nova palavra-passe para ' + r.email + ' (m\u00edn. 12 caracteres)'); if (!p) return; return this.run(() => this.api.post('/api/admin/utilizadores/' + r.id + '/senha', { password: p })); }

    drop(r) { if (!confirm('Remover o acesso de ' + r.email + '?')) return; return this.run(() => this.api.del('/api/admin/utilizadores/' + r.id)); }
  }

  window.TeamView = TeamView;
})();
