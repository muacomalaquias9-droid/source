(function () {
  class I18n {
    constructor() {
      this.strings = {};
      this.lang = document.documentElement.lang || 'pt';
    }

    async load(lang) {
      const data = await window.api.get('/api/i18n?lang=' + encodeURIComponent(lang || this.lang));
      this.strings = data.strings;
      this.lang = data.lang;
    }

    t(key, fallback) {
      return this.strings[key] || fallback || key;
    }
  }

  window.i18n = new I18n();
})();
