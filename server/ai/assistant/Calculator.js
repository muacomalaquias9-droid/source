'use strict';

class Calculator {
  constructor() {
    this.units = {
      km: ['c', 1000], m: ['c', 1], metro: ['c', 1], metros: ['c', 1], cm: ['c', 0.01], mm: ['c', 0.001], milha: ['c', 1609.344], milhas: ['c', 1609.344], mi: ['c', 1609.344], pe: ['c', 0.3048], pes: ['c', 0.3048], ft: ['c', 0.3048], polegada: ['c', 0.0254], polegadas: ['c', 0.0254], jarda: ['c', 0.9144], jardas: ['c', 0.9144], quilometros: ['c', 1000], quilometro: ['c', 1000],
      kg: ['m', 1], g: ['m', 0.001], grama: ['m', 0.001], gramas: ['m', 0.001], quilo: ['m', 1], quilos: ['m', 1], libra: ['m', 0.45359237], libras: ['m', 0.45359237], lb: ['m', 0.45359237], onca: ['m', 0.0283495], oncas: ['m', 0.0283495], tonelada: ['m', 1000], toneladas: ['m', 1000],
      l: ['v', 1], litro: ['v', 1], litros: ['v', 1], ml: ['v', 0.001], galao: ['v', 3.78541], galoes: ['v', 3.78541],
      celsius: ['t'], fahrenheit: ['t'], kelvin: ['t'], c: ['t'], f: ['t'], k: ['t'],
      bytes: ['d', 1], kb: ['d', 1024], mb: ['d', 1048576], gb: ['d', 1073741824], tb: ['d', 1099511627776],
      segundos: ['s', 1], minutos: ['s', 60], horas: ['s', 3600], dias: ['s', 86400], semanas: ['s', 604800]
    };
  }

  parse(src) {
    const tokens = src.match(/\d+(?:\.\d+)?|[a-z]+|[+\-*/^()%]/g) || [];
    let pos = 0;
    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    const fail = () => { throw new Error('expressao'); };
    const fns = { sqrt: Math.sqrt, raiz: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, abs: Math.abs };
    const primary = () => {
      const t = next();
      if (t === undefined) fail();
      if (/^\d/.test(t)) {
        let v = parseFloat(t);
        while (peek() === '%') { next(); v /= 100; }
        return v;
      }
      if (t === '(') { const v = expr(); if (next() !== ')') fail(); return v; }
      if (t === '-') return -power();
      if (t === '+') return power();
      if (t === 'pi') return Math.PI;
      if (t === 'e') return Math.E;
      if (fns[t]) { const arg = primary(); return fns[t](arg); }
      return fail();
    };
    const power = () => {
      const b = primary();
      if (peek() === '^') { next(); return Math.pow(b, power()); }
      return b;
    };
    const term = () => {
      let v = power();
      while (peek() === '*' || peek() === '/' || peek() === 'x') {
        const op = next();
        const r = power();
        v = op === '/' ? v / r : v * r;
      }
      return v;
    };
    const expr = () => {
      let v = term();
      while (peek() === '+' || peek() === '-') {
        const op = next();
        const r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    };
    const result = expr();
    if (pos < tokens.length) fail();
    return result;
  }

  format(n) {
    if (!Number.isFinite(n)) return null;
    const r = Math.abs(n) >= 1e15 || (Math.abs(n) < 1e-6 && n !== 0) ? n.toExponential(6) : String(Math.round(n * 1e10) / 1e10);
    if (/e/.test(r)) return r;
    const [i, d] = r.split('.');
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (d ? ',' + d : '');
  }

  normalize(text) {
    return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/(\d)\s*,\s*(\d)/g, '$1.$2').replace(/(\d) (?=\d{3}\b)/g, '$1')
      .replace(/raiz quadrada de/g, 'sqrt').replace(/\b(mais)\b/g, '+').replace(/\b(menos)\b/g, '-')
      .replace(/\b(vezes|multiplicado por)\b/g, '*').replace(/\b(dividido por|a dividir por)\b/g, '/')
      .replace(/\belevado a\b/g, '^').replace(/\b(\d+(?:\.\d+)?)\s*por cento de\b/g, '$1% *').replace(/(\d)\s*%\s*de\s*/g, '$1% * ');
  }

  convert(norm) {
    const m = norm.match(/(-?\d+(?:\.\d+)?)\s*([a-z]+)\s+(?:em|para|to|in|a)\s+([a-z]+)/);
    if (!m) return null;
    const value = parseFloat(m[1]);
    const from = this.units[m[2]];
    const to = this.units[m[3]];
    if (!from || !to || from[0] !== to[0]) return null;
    if (from[0] === 't') {
      const toC = { celsius: (x) => x, c: (x) => x, fahrenheit: (x) => (x - 32) * 5 / 9, f: (x) => (x - 32) * 5 / 9, kelvin: (x) => x - 273.15, k: (x) => x - 273.15 };
      const fromC = { celsius: (x) => x, c: (x) => x, fahrenheit: (x) => x * 9 / 5 + 32, f: (x) => x * 9 / 5 + 32, kelvin: (x) => x + 273.15, k: (x) => x + 273.15 };
      const out = fromC[m[3]](toC[m[2]](value));
      return { text: this.format(value) + ' ' + m[2] + ' = **' + this.format(Math.round(out * 1e4) / 1e4) + " " + m[3] + '**' };
    }
    const out = value * from[1] / to[1];
    return { text: this.format(value) + ' ' + m[2] + ' = **' + this.format(Math.round(out * 1e4) / 1e4) + " " + m[3] + '**' };
  }

  solve(text) {
    const norm = this.normalize(text).replace(/\b(quanto e|quanto da|quanto fica|quanto sera|calcula|calcular|calcule|resolve|resolver|resultado de|qual e o resultado de|what is|calculate|how much is|compute)\b/g, ' ').replace(/[?=]/g, ' ').replace(/\s+/g, ' ').trim();
    const conv = this.convert(norm);
    if (conv) return conv;
    if (!/\d/.test(norm) || !/[+\-*/^%]|sqrt|\d\s*x\s*\d/.test(norm)) return null;
    if (/[a-wyz]{3,}/.test(norm.replace(/sqrt|raiz|sin|cos|tan|log|ln|abs|pi/g, ''))) return null;
    try {
      const v = this.parse(norm);
      const out = this.format(v);
      if (out === null) return { text: 'Esse c\u00e1lculo n\u00e3o tem resultado definido (divis\u00e3o por zero ou fora do dom\u00ednio).' };
      return { text: '**' + out + '**' };
    } catch (e) { return null; }
  }
}

module.exports = Calculator;
