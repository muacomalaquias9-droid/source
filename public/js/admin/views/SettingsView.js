(function () {
  const h = window.h;

  class SettingsView extends window.BaseView {
    get title() { return 'Definicoes'; }

    async render(root) {
      const d = await this.api.get('/api/admin/definicoes');
      const inputs = {};
      const secretsTouched = new Set();
      Object.entries(d.groups).forEach(([group, items]) => {
        const nodes = items.map((s) => {
          let input;
          if (s.type === 'boolean') input = h('input', { type: 'checkbox', checked: !!s.value });
          else if (s.type === 'json') input = h('textarea', { rows: 3, value: JSON.stringify(s.value) });
          else input = h('input', { type: s.secret ? 'password' : s.type === 'number' ? 'number' : 'text', value: s.value === undefined ? '' : s.value });
          if (s.secret) input.addEventListener('input', () => secretsTouched.add(s.key));
          inputs[s.key] = { input, type: s.type, secret: s.secret };
          return s.type === 'boolean' ? h('label', { class: 'check' }, input, s.label) : this.field(s.label, input);
        });
        root.appendChild(this.box(group, ...nodes));
      });
      root.appendChild(this.button('Guardar definicoes', async () => {
        const values = {};
        for (const [key, f] of Object.entries(inputs)) {
          if (f.secret && !secretsTouched.has(key)) continue;
          if (f.type === 'boolean') values[key] = f.input.checked;
          else if (f.type === 'number') values[key] = Number(f.input.value);
          else if (f.type === 'json') { try { values[key] = JSON.parse(f.input.value); } catch (e) { throw new Error('JSON invalido em ' + key); } }
          else values[key] = f.input.value;
        }
        await this.api.put('/api/admin/definicoes', { values });
        window.toast.ok('Definicoes guardadas');
      }));
    }
  }

  window.SettingsView = SettingsView;
})();
