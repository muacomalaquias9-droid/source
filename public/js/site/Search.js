(function () {
  class Search {
    constructor(form) {
      this.form = form;
      this.input = form.querySelector('input');
      this.list = form.querySelector('.search__list');
      this.timer = null;
      this.input.addEventListener('input', () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 220); });
      document.addEventListener('click', (e) => { if (!form.contains(e.target)) this.list.hidden = true; });
    }

    async run() {
      const q = this.input.value.trim();
      if (q.length < 2) { this.list.hidden = true; return; }
      try {
        const data = await window.api.get('/api/pesquisa/sugestoes?q=' + encodeURIComponent(q));
        this.list.textContent = '';
        data.items.forEach((i) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = i.url;
          a.textContent = i.title;
          li.appendChild(a);
          this.list.appendChild(li);
        });
        this.list.hidden = !data.items.length;
      } catch (e) { this.list.hidden = true; }
    }
  }

  window.Search = Search;
})();
