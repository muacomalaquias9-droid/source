(function () {
  class Dom {
    static h(tag, attrs, ...kids) {
      const el = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs || {})) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (k === 'value') el.value = v;
        else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') el[k] = !!v;
        else el.setAttribute(k, v === true ? '' : v);
      }
      Dom.add(el, kids);
      return el;
    }

    static add(el, kids) {
      for (const k of kids.flat(Infinity)) {
        if (k === undefined || k === null || k === false) continue;
        el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
      }
    }

    static clear(el) { el.textContent = ''; return el; }

    static icon(name) {
      const span = document.createElement('span');
      span.className = 'ico';
      Dom.cache = Dom.cache || new Map();
      if (!Dom.cache.has(name)) Dom.cache.set(name, fetch('/icones/' + name + '.svg').then((r) => r.text()));
      Dom.cache.get(name).then((svg) => { const doc = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement; if (doc && doc.nodeName === 'svg') span.appendChild(document.importNode(doc, true)); });
      return span;
    }

    static date(v) {
      if (!v) return '-';
      const d = new Date(v);
      return isNaN(d) ? '-' : d.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
    }

    static bytes(n) {
      if (n > 1048576) return (n / 1048576).toFixed(1) + ' MB';
      if (n > 1024) return Math.round(n / 1024) + ' KB';
      return n + ' B';
    }
  }

  window.Dom = Dom;
  window.h = Dom.h;
})();
