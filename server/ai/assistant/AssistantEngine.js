'use strict';
const Tokenizer = require('../Tokenizer');
const Bm25Index = require('../Bm25Index');
const Text = require('../../core/Text');
const Calculator = require('./Calculator');
const SmallTalk = require('./SmallTalk');
const WebSearch = require('./WebSearch');
const Knowledge = require('./Knowledge');

class AssistantEngine {
  constructor(chat, ia, settings, config, logger) {
    this.chat = chat;
    this.ia = ia;
    this.settings = settings;
    this.calc = new Calculator();
    this.talk = new SmallTalk();
    this.web = new WebSearch(config, logger);
    this.know = new Knowledge();
  }

  chunks(text) {
    const paras = String(text).split(/\n{1,}/).map((p) => p.trim()).filter((p) => p.length > 20);
    const out = [];
    let cur = '';
    for (const p of paras) {
      if ((cur + ' ' + p).length > 700 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p;
    }
    if (cur) out.push(cur);
    return out.length ? out : Tokenizer.sentences(text).reduce((a, s, i) => { if (i % 4 === 0) a.push(s); else a[a.length - 1] += ' ' + s; return a; }, []);
  }

  docReply(input, norm) {
    const docs = (input.docs || []).filter((d) => d.text);
    const fresh = (input.attachments || []).filter((a) => a.kind === 'documento' && a.text);
    const images = (input.attachments || []).filter((a) => a.kind === 'imagem');
    const bin = (input.attachments || []).filter((a) => a.kind === 'binario');
    if (bin.length && !fresh.length) return { text: 'Recebi **' + bin[0].name + '**, mas n\u00e3o consigo ler esse formato. Envia TXT, MD, CSV, JSON, DOCX ou PDF com texto.', intent: 'anexo' };
    if (images.length && !fresh.length) {
      return { text: 'Recebi a imagem **' + images[0].name + '** e guardei-a na conversa. Ainda **n\u00e3o consigo interpretar o conte\u00fado de imagens** (n\u00e3o tenho vis\u00e3o). Se a captura tiver texto, cola-o aqui ou envia o documento em PDF/DOCX/TXT e eu leio, resumo e respondo \u00e0s tuas perguntas.', intent: 'anexo' };
    }
    const target = fresh.length ? fresh : docs.slice(-3);
    if (!target.length) return null;
    const asksSummary = /\b(resum[aeo]r?|resumo|sintetiz|o que (diz|tem|contem)|do que (fala|trata)|summari[sz]e|principais pontos|pontos principais|ideias principais)\b/.test(norm);
    const empty = fresh.length && Tokenizer.tokens(norm).length < 2;
    if (asksSummary || empty) {
      const d = target[target.length - 1];
      const sum = this.ia.summarizer.summarize(d.text, 5, '');
      const words = Text.words(d.text);
      const ents = this.ia.entities ? this.ia.entities.extract(d.text, 6) : [];
      let text = '**' + d.name + '** \u2014 ' + words + ' palavras (~' + Text.readingMinutes(d.text) + ' min de leitura).\n\n**Resumo**\n' + sum;
      if (ents && ents.length) text += '\n\n**Nomes e temas citados:** ' + ents.map((e) => e.text || e.name || e).slice(0, 6).join(', ');
      text += '\n\nPodes perguntar-me o que quiseres sobre este documento.';
      return { text, intent: 'documento', refs: [] };
    }
    const index = new Bm25Index();
    target.forEach((d, di) => Tokenizer.sentences(d.text).forEach((c, ci) => { if (c.length > 15) index.add(di + ':' + ci, c, { doc: d.name, text: c }); }));
    const q = this.chat.cleanQuery(norm);
    const qTokens = [...new Set(Tokenizer.tokens(q || norm))];
    const hits = index.search(q || norm, 3).filter((h) => qTokens.length && qTokens.filter((t) => h.meta.terms.includes(t)).length / qTokens.length >= 0.4);
    if (!hits.length) return fresh.length ? { text: 'Li o documento **' + target[0].name + '** mas n\u00e3o encontrei uma passagem que responda a isso. Reformula a pergunta ou pede um resumo.', intent: 'documento' } : null;
    return { text: 'No documento **' + hits[0].meta.doc + '**:\n' + hits.slice(0, 2).map((h) => '\u2022 ' + h.meta.text).join('\n'), intent: 'documento', refs: [] };
  }

  webEnabled(input) {
    return input.web !== false && this.settings.get('ia.pesquisaWeb', true);
  }

  relevant(query, text) {
    const q = [...new Set(Tokenizer.tokens(query))];
    if (!q.length) return false;
    const t = new Set(Tokenizer.tokens(text));
    return q.filter((x) => t.has(x)).length / q.length >= 0.5;
  }

  composeWeb(query, data, lang) {
    const refs = [];
    const parts = [];
    if (data.wiki && this.relevant(query, data.wiki.title + ' ' + data.wiki.extract.slice(0, 300))) {
      parts.push('**' + data.wiki.title + '**\n' + Text.truncate(Tokenizer.sentences(data.wiki.extract).slice(0, 3).join(' '), 600));
      refs.push({ kind: 'web', title: data.wiki.title + ' \u2014 Wikip\u00e9dia', url: data.wiki.url, meta: 'wikipedia.org' });
    }
    const rows = data.results.filter((r) => r.snippet || r.title).slice(0, 4);
    if (!parts.length && rows.length) {
      const picks = rows.filter((r) => r.snippet).slice(0, 2).map((r) => '\u2022 ' + this.chat.bestSentence(r.snippet, query));
      if (picks.length) parts.push('Encontrei isto na web sobre \u00ab' + query + '\u00bb:\n' + picks.join('\n'));
    } else if (rows.length) {
      parts.push('Mais resultados:\n' + rows.slice(0, 2).map((r) => '\u2022 **' + r.title + '**' + (r.snippet ? ' \u2014 ' + Text.truncate(r.snippet, 150) : '')).join('\n'));
    }
    for (const r of rows) {
      let host = '';
      try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch (e) { continue; }
      if (refs.length < 5 && !refs.some((x) => x.url === r.url)) refs.push({ kind: 'web', title: r.title, url: r.url, meta: host });
    }
    if (!parts.length) return null;
    return { text: parts.join('\n\n'), refs, engine: data.engine || (data.wiki ? 'Wikip\u00e9dia' : 'Web') };
  }

  webQuery(input, norm) {
    let q = this.chat.cleanQuery(norm).replace(/\b(no google|na web|na internet|online|pesquisa|pesquisar|procura|busca|buscar|google|me diz|diz me|quero saber|gostava de saber|sabes|sabe)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const prev = (input.history || []).filter((m) => m.role === 'utilizador').slice(-2, -1)[0];
    if (prev && Tokenizer.tokens(q).length <= 2) q = (this.chat.cleanQuery(Tokenizer.normalize(prev.text)) + ' ' + q).trim();
    return q || norm;
  }

  async respond(input) {
    const norm = Tokenizer.normalize(input.text).replace(/[?!.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
    const doc = this.docReply(input, norm);
    if (doc) return { confidence: 1, answered: true, refs: [], ...doc };
    const calc = this.calc.solve(input.text);
    if (calc) return { intent: 'calculo', text: calc.text, refs: [], confidence: 1, answered: true };
    const talk = this.talk.respond(norm, { userName: input.userName });
    if (talk) return { intent: 'conversa', text: talk, refs: [], confidence: 1, answered: true };
    const fact = this.know.find(norm);
    if (fact) return { intent: 'conhecimento', text: fact, refs: [], confidence: 0.9, answered: true };
    const base = this.chat.respond(input);
    const explicit = /\b(google|na web|na internet|pesquisa (na|no) |pesquisa online|search the web|search online)\b/.test(norm);
    const kbHit = (base.refs || []).some((r) => r.kind === 'conhecimento');
    const siteIntent = !['search', 'explain'].includes(base.intent) && base.answered;
    if (siteIntent || (kbHit && !explicit) || !this.webEnabled(input)) return base;
    const query = this.webQuery(input, norm);
    if (Tokenizer.tokens(query).length === 0) return base;
    let composed = null;
    if (input.onState) input.onState('web');
    try { composed = this.composeWeb(query, await this.web.search(query, input.lang || 'pt'), input.lang); } catch (e) { composed = null; }
    if (!composed) {
      if (base.answered) return base;
      return { ...base, text: 'Ainda n\u00e3o tenho uma resposta segura para isso. Posso ajudar melhor se me deres mais contexto, por exemplo: de que pa\u00eds, \u00e0rea ou per\u00edodo falas? Entretanto, posso procurar not\u00edcias do portal sobre o tema, fazer contas, resumir um documento ou simplesmente conversar.' };
    }
    const siteRefs = base.answered ? base.refs.filter((r) => r.kind === 'artigo').slice(0, 2) : [];
    let text = composed.text;
    if (siteRefs.length) text += '\n\nNo O OLHO tamb\u00e9m h\u00e1:\n' + siteRefs.map((r) => '\u2022 **' + r.title + '**').join('\n');
    return { intent: 'web', text, refs: [...composed.refs, ...siteRefs], confidence: 0.8, answered: true, engine: composed.engine, query };
  }
}

module.exports = AssistantEngine;
