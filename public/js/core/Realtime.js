(function () {
  class Realtime {
    constructor() {
      this.handlers = new Map();
      this.source = null;
      this.live = false;
    }

    on(event, fn) {
      if (!this.handlers.has(event)) this.handlers.set(event, []);
      this.handlers.get(event).push(fn);
      if (this.source) this.bind(event);
    }

    bind(event) {
      this.source.addEventListener(event, (e) => {
        let data = {};
        try { data = JSON.parse(e.data); } catch (err) { /* ignorado */ }
        (this.handlers.get(event) || []).forEach((fn) => fn(data));
      });
    }

    start() {
      if (!window.EventSource || this.source) return;
      this.source = new EventSource('/api/tempo-real');
      this.source.addEventListener('ligado', () => { this.live = true; const el = document.querySelector('[data-live]'); if (el) el.classList.add('is-on'); });
      this.source.onerror = () => { this.live = false; const el = document.querySelector('[data-live]'); if (el) el.classList.remove('is-on'); };
      for (const event of this.handlers.keys()) this.bind(event);
    }
  }

  window.realtime = new Realtime();
})();
