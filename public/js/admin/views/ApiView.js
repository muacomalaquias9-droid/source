(function () {
  const h = window.h;

  class ApiView extends window.BaseView {
    get title() { return 'API e treino da IA'; }

    async render(root) {
      const d = await this.api.get('/api/admin/api/chaves');
      const base = location.origin;
      const name = h('input', { placeholder: 'Nome da chave (ex.: aplicacao movel)', maxlength: 80 });
      const out = h('div', { class: 'keyout', hidden: true });
      root.appendChild(this.box('API do OLHO 1.0', h('p', { class: 'hint', text: 'A API \u00e9 pr\u00f3pria do O OLHO: qualquer aplica\u00e7\u00e3o sua pode conversar com o modelo OLHO 1.0 enviando uma chave.' }),
        h('div', { class: 'bar' }, name, this.button('Criar chave', async () => {
          const r = await this.api.post('/api/admin/api/chaves', { name: name.value });
          out.hidden = false;
          window.Dom.clear(out).append(h('p', { class: 'hint', text: 'Copie agora. Esta chave n\u00e3o volta a ser mostrada:' }), h('code', { class: 'mono', text: r.key }));
          name.value = '';
          const t = await this.api.get('/api/admin/api/chaves'); this.fill(list, t.items);
        })), out));
      const list = h('div', {});
      root.appendChild(this.box('Chaves', list));
      this.fill(list, d.items);
      root.appendChild(this.box('Como usar', h('pre', { class: 'code', text: 'curl -X POST ' + base + '/api/v1/chat \\\n  -H "Authorization: Bearer olho_SUA_CHAVE" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"message":"Qual \u00e9 a capital de Angola?"}\'\n\n# resposta\n{"ok":true,"model":"olho-1.0","reply":"...","intent":"...","sources":[]}\n\nGET ' + base + '/api/v1/modelo  (informa\u00e7\u00e3o p\u00fablica do modelo)\nLimite: 60 pedidos por minuto por chave.' })));
      const q = h('input', { placeholder: 'Escreva uma pergunta para testar o OLHO 1.0' });
      const ans = h('div', { class: 'hint' });
      root.appendChild(this.box('Testar o modelo', h('div', { class: 'bar' }, q, this.button('Perguntar', async () => { const r = await this.api.post('/api/admin/ia/testar', { message: q.value, web: false }); ans.textContent = r.reply + (r.answered ? '' : '  [sem resposta segura: adicione-a em IA > Conhecimento]'); })), ans));
    }

    fill(box, items) {
      window.Dom.clear(box).appendChild(this.table([
        { label: 'Nome', key: 'name' }, { label: 'Prefixo', render: (r) => h('span', { class: 'mono', text: r.prefix + '\u2026' }) },
        { label: 'Estado', render: (r) => this.pill(r.active ? 'ativa' : 'revogada', r.active ? 'ok' : 'er') },
        { label: 'Pedidos', key: 'requests' }, { label: '\u00daltimo uso', render: (r) => window.Dom.date(r.lastUsedAt) },
        { label: '', render: (r) => h('span', { class: 'bar' },
          h('button', { class: 'linklike', type: 'button', onclick: async () => { await this.api.patch('/api/admin/api/chaves/' + r.id, { active: !r.active }); this.refresh(); } }, r.active ? 'Revogar' : 'Reativar'),
          h('button', { class: 'linklike', type: 'button', onclick: async () => { if (!confirm('Apagar esta chave?')) return; await this.api.del('/api/admin/api/chaves/' + r.id); this.refresh(); } }, 'Apagar')) }
      ], items));
    }
  }

  window.ApiView = ApiView;
})();
