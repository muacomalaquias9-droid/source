(function () {
  const h = window.h;

  class BaseView {
    constructor(app) {
      this.app = app;
      this.api = window.api;
      this.root = null;
    }

    get title() { return ''; }

    async mount(root, params) {
      this.root = root;
      this.params = params || [];
      window.Dom.clear(root);
      try { await this.render(root); } catch (e) { root.appendChild(h('div', { class: 'box' }, h('p', { class: 'form-error', text: e.message }))); }
    }

    refresh() { return this.mount(this.root, this.params); }

    box(title, ...kids) { return h('section', { class: 'box' }, title ? h('h2', { text: title }) : null, ...kids); }

    kpi(label, value) { return h('div', { class: 'kpi' }, h('b', { text: String(value) }), h('span', { text: label })); }

    pill(text, kind) { return h('span', { class: 'pill' + (kind ? ' pill--' + kind : ''), text }); }

    table(cols, rows) {
      const head = h('tr', {}, cols.map((c) => h('th', { text: c.label })));
      const body = rows.map((r) => h('tr', {}, cols.map((c) => h('td', {}, c.render ? c.render(r) : (r[c.key] === undefined ? '' : String(r[c.key]))))));
      return h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, head), h('tbody', {}, body.length ? body : h('tr', {}, h('td', { colspan: cols.length, class: 'hint', text: 'Sem registos.' })))));
    }

    button(label, fn, kind) {
      return h('button', { type: 'button', class: 'btn btn--sm' + (kind ? ' btn--' + kind : ''), onclick: async (e) => { e.target.disabled = true; try { await fn(); } catch (err) { window.toast.error(err.message); } e.target.disabled = false; } }, label);
    }

    field(label, input) { return h('label', {}, label, input); }

    formFields(spec, values) {
      const inputs = {};
      const nodes = spec.map((f) => {
        let input;
        const v = values && values[f.name] !== undefined ? values[f.name] : f.default;
        if (f.type === 'select') input = h('select', { name: f.name }, f.options.map((o) => h('option', { value: o[0], selected: String(o[0]) === String(v) }, o[1])));
        else if (f.type === 'textarea') input = h('textarea', { name: f.name, rows: f.rows || 4, value: v === undefined ? '' : v });
        else if (f.type === 'checkbox') { input = h('input', { type: 'checkbox', name: f.name, checked: !!v }); inputs[f.name] = input; return h('label', { class: 'check' }, input, f.label); }
        else input = h('input', { name: f.name, type: f.type || 'text', value: v === undefined ? '' : v, placeholder: f.placeholder, maxlength: f.max });
        inputs[f.name] = input;
        return this.field(f.label, input);
      });
      const read = () => Object.fromEntries(spec.map((f) => [f.name, f.type === 'checkbox' ? inputs[f.name].checked : f.type === 'number' ? Number(inputs[f.name].value) : inputs[f.name].value]));
      return { nodes, read };
    }

    async dialog(title, spec, values, onSave) {
      const f = this.formFields(spec, values);
      const err = h('p', { class: 'form-error', hidden: true });
      this.app.modal.open(title, h('form', { onsubmit: async (e) => { e.preventDefault(); try { await onSave(f.read()); this.app.modal.close(); await this.refresh(); window.toast.ok('Guardado'); } catch (x) { err.textContent = x.fields ? Object.entries(x.fields).map(([k, m]) => k + ': ' + m).join(' | ') : x.message; err.hidden = false; } } }, f.nodes, err, h('button', { class: 'btn', type: 'submit' }, 'Guardar')));
    }

    pager(page, pages, go) {
      if (!pages || pages < 2) return null;
      return h('div', { class: 'bar' }, this.button('\u2190', () => go(page - 1), 'ghost'), h('span', { text: page + ' / ' + pages }), this.button('\u2192', () => go(page + 1), 'ghost'));
    }
  }

  window.BaseView = BaseView;
})();
