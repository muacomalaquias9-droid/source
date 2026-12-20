(function () {
  class Lens {
    constructor(root) {
      this.root = root;
      this.el = document.createElement('span');
      this.el.className = 'lens';
      this.root.insertBefore(this.el, this.root.firstChild);
      this.update(true);
      addEventListener('resize', () => this.update(true));
      if (this.root.scrollWidth > this.root.clientWidth) this.root.addEventListener('scroll', () => this.update(true), { passive: true });
    }

    update(instant) {
      const on = this.root.querySelector('.is-on');
      if (!on) { this.el.classList.remove('is-ready'); return; }
      const apply = () => {
        this.el.style.left = on.offsetLeft + 'px';
        this.el.style.width = on.offsetWidth + 'px';
        this.el.classList.add('is-ready');
      };
      if (instant && !this.el.classList.contains('is-ready')) {
        const t = this.el.style.transition;
        this.el.style.transition = 'none';
        apply();
        void this.el.offsetWidth;
        this.el.style.transition = t;
      } else apply();
    }

    static mount() {
      window.lenses = Array.from(document.querySelectorAll('[data-lens-nav]')).map((r) => new Lens(r));
    }

    static refresh() {
      (window.lenses || []).forEach((l) => l.update());
    }
  }

  window.Lens = Lens;
})();
