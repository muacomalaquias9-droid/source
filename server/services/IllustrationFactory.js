'use strict';

class IllustrationFactory {
  constructor() {
    this.palette = { rede: '#0e7cff', ciber: '#12b5a6', ia: '#7c5cff', direito: '#f2a516', tecnologia: '#0e7cff', mineracao: '#d6753c', energia: '#f2a516', geopolitica: '#2fa84f' };
    this.themes = Object.keys(this.palette);
  }

  rng(seed) {
    let a = 0;
    for (const c of String(seed)) a = (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  svg(theme, seed) {
    const key = this.themes.includes(theme) ? theme : 'rede';
    const r = this.rng(key + ':' + seed);
    const accent = this.palette[key];
    const body = this[key] ? this[key](r, accent) : this.rede(r, accent);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" role="img" aria-hidden="true"><defs><linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#07111f"/><stop offset="1" stop-color="#0b2347"/></linearGradient><radialGradient id="brilho" cx="0.72" cy="0.45" r="0.6"><stop offset="0" stop-color="${accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient><pattern id="pontos" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4" fill="#ffffff" fill-opacity="0.09"/></pattern></defs><rect width="1200" height="630" fill="url(#fundo)"/><rect width="1200" height="630" fill="url(#pontos)"/><rect width="1200" height="630" fill="url(#brilho)"/>${body}</svg>`;
  }

  line(x1, y1, x2, y2, c, o, w) {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-opacity="${o}" stroke-width="${w || 2}"/>`;
  }

  rede(r, c) {
    let out = '';
    for (let i = 0; i < 9; i++) out += `<ellipse cx="760" cy="315" rx="${420 - i * 38}" ry="${190 - i * 16}" fill="none" stroke="${c}" stroke-opacity="${0.12 + i * 0.03}" stroke-width="2"/>`;
    out += `<path d="M300 315 Q760 40 1220 315 Q760 590 300 315Z" fill="#071a33" stroke="${c}" stroke-width="5"/><circle cx="760" cy="315" r="118" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="4"/><circle cx="760" cy="315" r="64" fill="#07111f" stroke="#fff" stroke-opacity="0.8" stroke-width="3"/><circle cx="790" cy="290" r="18" fill="#fff"/>`;
    for (let i = 0; i < 14; i++) { const a = (Math.PI * 2 * i) / 14; out += this.line(760 + Math.cos(a) * 140, 315 + Math.sin(a) * 140, 760 + Math.cos(a) * (170 + r() * 50), 315 + Math.sin(a) * (170 + r() * 50), c, 0.6, 3); }
    return out;
  }

  ciber(r, c) {
    let out = '';
    for (let i = 0; i < 16; i++) {
      let x = 60 + r() * 500;
      let y = 40 + r() * 550;
      let d = `M${x | 0} ${y | 0}`;
      for (let s = 0; s < 4; s++) { if (r() > 0.5) x += (r() > 0.5 ? 1 : -1) * (40 + r() * 110); else y += (r() > 0.5 ? 1 : -1) * (40 + r() * 90); d += ` L${x | 0} ${y | 0}`; }
      out += `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="0.35" stroke-width="2"/><circle cx="${x | 0}" cy="${y | 0}" r="5" fill="${c}"/>`;
    }
    out += `<path d="M830 90 L1010 150 V320 C1010 440 930 520 830 560 C730 520 650 440 650 320 V150Z" fill="#081a33" stroke="${c}" stroke-width="6"/><path d="M830 130 L970 178 V318 C970 410 905 478 830 512 C755 478 690 410 690 318 V178Z" fill="${c}" fill-opacity="0.16"/><circle cx="830" cy="300" r="42" fill="none" stroke="#fff" stroke-width="8"/><rect x="808" y="322" width="44" height="70" rx="8" fill="#fff"/><rect x="822" y="338" width="16" height="30" rx="8" fill="#081a33"/>`;
    return out;
  }

  ia(r, c) {
    const layers = [3, 5, 6, 5, 3];
    const pts = layers.map((n, li) => Array.from({ length: n }, (_, i) => [560 + li * 130, 315 + (i - (n - 1) / 2) * 84 + (r() - 0.5) * 18]));
    let out = '';
    for (let l = 0; l < pts.length - 1; l++) for (const a of pts[l]) for (const b of pts[l + 1]) out += this.line(a[0] | 0, a[1] | 0, b[0] | 0, b[1] | 0, c, 0.22, 1.5);
    for (const layer of pts) for (const [x, y] of layer) out += `<circle cx="${x | 0}" cy="${y | 0}" r="${14 + (r() * 6 | 0)}" fill="#081a33" stroke="${c}" stroke-width="3"/><circle cx="${x | 0}" cy="${y | 0}" r="5" fill="#fff"/>`;
    return out + `<rect x="90" y="250" width="320" height="16" rx="8" fill="${c}" fill-opacity="0.5"/><rect x="90" y="290" width="240" height="16" rx="8" fill="#fff" fill-opacity="0.25"/><rect x="90" y="330" width="280" height="16" rx="8" fill="#fff" fill-opacity="0.18"/>`;
  }

  direito(r, c) {
    return `<rect x="800" y="150" width="16" height="360" fill="#fff" fill-opacity="0.85"/><rect x="730" y="504" width="156" height="22" rx="6" fill="${c}"/><path d="M560 190 L1056 190" stroke="${c}" stroke-width="10" stroke-linecap="round"/><circle cx="808" cy="150" r="22" fill="${c}"/><path d="M590 190 L520 330 H660Z M1026 190 L956 330 H1096Z" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="3"/><path d="M500 330 H680 A90 70 0 0 1 500 330Z M936 330 H1116 A90 70 0 0 1 936 330Z" fill="${c}" fill-opacity="0.5" stroke="${c}" stroke-width="4"/><rect x="110" y="190" width="260" height="330" rx="14" fill="#081a33" stroke="#fff" stroke-opacity="0.4" stroke-width="3"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="140" y="${230 + i * 38}" width="${i % 3 === 2 ? 120 : 200}" height="10" rx="5" fill="#fff" fill-opacity="${0.45 - i * 0.04}"/>`).join('')}<circle cx="320" cy="470" r="22" fill="none" stroke="${c}" stroke-width="5"/>`;
  }

  tecnologia(r, c) {
    let out = `<rect x="640" y="170" width="290" height="290" rx="30" fill="#081a33" stroke="${c}" stroke-width="6"/><rect x="700" y="230" width="170" height="170" rx="16" fill="${c}" fill-opacity="0.22" stroke="#fff" stroke-opacity="0.8" stroke-width="3"/><text x="785" y="330" font-family="monospace" font-size="52" fill="#fff" text-anchor="middle">01</text>`;
    for (let i = 0; i < 6; i++) { const p = 670 + i * 46; out += `<rect x="${p}" y="130" width="12" height="40" fill="${c}"/><rect x="${p}" y="460" width="12" height="40" fill="${c}"/><rect x="600" y="${200 + i * 46}" width="40" height="12" fill="${c}"/><rect x="930" y="${200 + i * 46}" width="40" height="12" fill="${c}"/>`; }
    for (let i = 0; i < 6; i++) out += `<circle cx="785" cy="315" r="${260 + i * 36}" fill="none" stroke="${c}" stroke-opacity="${0.18 - i * 0.025}" stroke-width="2"/>`;
    return out;
  }

  mineracao(r, c) {
    let out = `<polygon points="0,630 0,420 180,300 320,400 520,230 720,420 900,320 1200,470 1200,630" fill="#0a1c36"/><polygon points="0,630 0,500 230,420 420,500 640,360 880,500 1060,430 1200,520 1200,630" fill="#10294d"/>`;
    for (let i = 0; i < 6; i++) { const x = 600 + i * 90 + r() * 30; const h = 120 + r() * 160; out += `<polygon points="${x | 0},${(500 - h) | 0} ${(x + 38) | 0},${(520 - h * 0.7) | 0} ${(x + 38) | 0},500 ${x | 0},530 ${(x - 38) | 0},500 ${(x - 38) | 0},${(520 - h * 0.7) | 0}" fill="${c}" fill-opacity="${0.5 + r() * 0.4}" stroke="#fff" stroke-opacity="0.6" stroke-width="2"/>`; }
    return out + `<circle cx="200" cy="150" r="60" fill="${c}" fill-opacity="0.5"/>`;
  }

  energia(r, c) {
    let out = `<rect x="0" y="470" width="1200" height="160" fill="#0a1c36"/>`;
    for (let i = 0; i < 5; i++) out += `<path d="M0 ${510 + i * 24} Q150 ${490 + i * 24} 300 ${510 + i * 24} T600 ${510 + i * 24} T900 ${510 + i * 24} T1200 ${510 + i * 24}" fill="none" stroke="${c}" stroke-opacity="${0.4 - i * 0.06}" stroke-width="3"/>`;
    out += `<path d="M700 470 L760 120 L820 470 M722 360 H798 M735 270 H785 M722 360 L785 270 M798 360 L735 270" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M760 120 L760 70" stroke="#fff" stroke-width="6"/><path d="M760 60 C730 20 770 10 760 -10 C800 20 800 50 760 60Z" fill="${c}"/><rect x="640" y="440" width="240" height="30" fill="${c}"/>`;
    for (let i = 0; i < 3; i++) out += `<g><line x1="${240 + i * 90}" y1="470" x2="${240 + i * 90}" y2="${330 - i * 20}" stroke="#fff" stroke-opacity="0.7" stroke-width="5"/><path d="M${240 + i * 90} ${330 - i * 20} l0 -70 M${240 + i * 90} ${330 - i * 20} l60 35 M${240 + i * 90} ${330 - i * 20} l-60 35" stroke="${c}" stroke-width="6" stroke-linecap="round"/></g>`;
    return out;
  }

  geopolitica(r, c) {
    let out = `<circle cx="780" cy="315" r="230" fill="#081a33" stroke="${c}" stroke-width="5"/>`;
    for (let i = 1; i < 6; i++) out += `<ellipse cx="780" cy="315" rx="${230 * (i / 6)}" ry="230" fill="none" stroke="${c}" stroke-opacity="0.35" stroke-width="2"/><ellipse cx="780" cy="315" rx="230" ry="${230 * (i / 6)}" fill="none" stroke="${c}" stroke-opacity="0.28" stroke-width="2"/>`;
    const pts = Array.from({ length: 6 }, () => [620 + r() * 320, 190 + r() * 250]);
    pts.forEach(([x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]; out += `<path d="M${x | 0} ${y | 0} Q${((x + nx) / 2) | 0} ${(Math.min(y, ny) - 90) | 0} ${nx | 0} ${ny | 0}" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="3" stroke-dasharray="8 8"/><circle cx="${x | 0}" cy="${y | 0}" r="9" fill="${c}" stroke="#fff" stroke-width="3"/>`; });
    return out;
  }
}

module.exports = IllustrationFactory;
