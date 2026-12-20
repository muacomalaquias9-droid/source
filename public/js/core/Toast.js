(function () {
  class Toast {
    show(message, kind) {
      const host = document.querySelector('[data-toasts]');
      if (!host) return;
      const el = document.createElement('div');
      el.className = 'toast' + (kind ? ' toast--' + kind : '');
      el.textContent = message;
      host.appendChild(el);
      setTimeout(() => el.remove(), 4200);
    }

    ok(m) { this.show(m, 'ok'); }
    error(m) { this.show(m, 'erro'); }
  }

  window.toast = new Toast();
})();
