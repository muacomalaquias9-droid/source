(function () {
  const NS = 'http://www.w3.org/2000/svg';

  class Charts {
    static node(name, attrs) {
      const el = document.createElementNS(NS, name);
      for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
      return el;
    }

    static line(series, keys) {
      const W = 600;
      const H = 200;
      const pad = 28;
      const svg = Charts.node('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', role: 'img' });
      const max = Math.max(1, ...series.flatMap((p) => keys.map((k) => p[k.key])));
      const step = (W - pad * 2) / Math.max(series.length - 1, 1);
      for (let i = 0; i <= 3; i++) {
        const y = pad / 2 + ((H - pad) / 3) * i;
        svg.appendChild(Charts.node('line', { x1: pad, x2: W - pad, y1: y, y2: y, stroke: 'currentColor', 'stroke-opacity': '.12' }));
        const t = Charts.node('text', { x: 2, y: y + 4, fill: 'currentColor', 'fill-opacity': '.6', 'font-size': '10' });
        t.textContent = Math.round(max - (max / 3) * i);
        svg.appendChild(t);
      }
      keys.forEach((k) => {
        const pts = series.map((p, i) => [pad + step * i, H - pad / 2 - (p[k.key] / max) * (H - pad * 1.5)]);
        svg.appendChild(Charts.node('path', { d: 'M' + pts.map((p) => p.join(',')).join('L'), fill: 'none', stroke: k.color, 'stroke-width': '2.4', 'stroke-linejoin': 'round' }));
        pts.forEach((p, i) => { const c = Charts.node('circle', { cx: p[0], cy: p[1], r: '3', fill: k.color }); const t = Charts.node('title'); t.textContent = series[i].day + ': ' + series[i][k.key]; c.appendChild(t); svg.appendChild(c); });
      });
      return svg;
    }

    static bars(items, color) {
      const box = document.createElement('div');
      const max = Math.max(1, ...items.map((i) => i.count));
      items.forEach((i) => {
        const row = document.createElement('div');
        row.className = 'bar';
        const label = document.createElement('span');
        label.textContent = i.name || i.slug;
        label.style.minWidth = '110px';
        const track = document.createElement('div');
        track.style.cssText = '';
        track.style.flex = '1';
        track.style.height = '8px';
        track.style.borderRadius = '6px';
        track.style.background = 'var(--bg3)';
        const fill = document.createElement('div');
        fill.style.height = '100%';
        fill.style.borderRadius = '6px';
        fill.style.width = Math.round((i.count / max) * 100) + '%';
        fill.style.background = color || 'var(--ac)';
        track.appendChild(fill);
        const n = document.createElement('b');
        n.textContent = i.count;
        row.append(label, track, n);
        box.appendChild(row);
      });
      if (!items.length) box.textContent = 'Sem dados ainda.';
      return box;
    }
  }

  window.Charts = Charts;
})();
