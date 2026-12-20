(function () {
  class Modal {
    constructor() {
      this.root = document.querySelector('[data-modal]');
      this.box = document.querySelector('[data-modal-box]');
      this.root.addEventListener('mousedown', (e) => { if (e.target === this.root) this.close(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close(); });
    }

    open(title, ...content) {
      window.Dom.clear(this.box);
      this.box.appendChild(window.h('div', { class: 'bar' }, window.h('h2', { text: title, style: undefined }), window.h('button', { class: 'icon-btn', type: 'button', onclick: () => this.close(), 'aria-label': 'Fechar' }, window.Dom.icon('fechar'))));
      window.Dom.add(this.box, content);
      this.root.hidden = false;
    }

    close() { this.root.hidden = true; }

    confirm(message) {
      return new Promise((resolve) => {
        this.open('Confirmar', window.h('p', { text: message }), window.h('div', { class: 'bar' }, window.h('button', { class: 'btn btn--danger', type: 'button', onclick: () => { this.close(); resolve(true); } }, 'Confirmar'), window.h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { this.close(); resolve(false); } }, 'Cancelar')));
      });
    }
  }

  window.Modal = Modal;
})();
