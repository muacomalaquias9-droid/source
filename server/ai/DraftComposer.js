'use strict';
const Tokenizer = require('./Tokenizer');
const Text = require('../core/Text');

class DraftComposer {
  constructor(embedder, summarizer, claims) {
    this.embedder = embedder;
    this.summarizer = summarizer;
    this.claims = claims;
    this.structures = {
      'seguranca-digital': ['Lead: o que aconteceu, quando e quem foi afectado', 'Vector do incidente e sistemas envolvidos', 'Medidas de mitigacao e recomendacoes oficiais', 'Impacto para utilizadores e organizacoes em Angola e Africa', 'O que ainda falta confirmar'],
      'inteligencia-artificial': ['Lead: o desenvolvimento e quem o anunciou', 'Como funciona e o que e novo', 'Limitacoes, riscos e posicao de especialistas', 'Implicacoes para Angola e Africa', 'O que ainda falta confirmar'],
      'direito-digital': ['Lead: a decisao, norma ou caso', 'Enquadramento legal aplicavel (verificar diploma e artigos)', 'Quem e afectado e que obrigacoes surgem', 'Posicao das autoridades e dos visados', 'O que ainda falta confirmar'],
      tecnologia: ['Lead: o anuncio ou desenvolvimento', 'Contexto e concorrencia', 'Impacto para utilizadores e mercado', 'Disponibilidade e relevancia em Angola e Africa', 'O que ainda falta confirmar'],
      mineracao: ['Lead: a decisao, descoberta ou resultado', 'Dados de producao, reservas e investimento (com fonte)', 'Contexto do mercado e dos precos', 'Impacto local e comunidades', 'O que ainda falta confirmar'],
      energia: ['Lead: o desenvolvimento no sector', 'Numeros de producao, precos ou capacidade (com fonte)', 'Contexto do mercado e posicao dos operadores', 'Impacto para Angola e Africa', 'O que ainda falta confirmar'],
      geopolitica: ['Lead: o acontecimento e os actores', 'Contexto historico e diplomatico', 'Posicoes oficiais e reaccoes', 'Consequencias para Angola, Africa e o plano internacional', 'O que ainda falta confirmar']
    };
    this.images = {
      'seguranca-digital': 'Infografico do incidente ou fotografia de arquivo licenciada; evitar capturas de ecra de sistemas comprometidos.',
      'inteligencia-artificial': 'Fotografia do interveniente ou ilustracao editorial propria; confirmar licenca de imagens de empresas.',
      'direito-digital': 'Fotografia do tribunal ou autoridade (agencia licenciada) ou infografico da norma.',
      tecnologia: 'Imagem oficial de imprensa do produto (confirmar termos de uso) ou fotografia propria.',
      mineracao: 'Fotografia de operacao mineira de agencia licenciada ou mapa/infografico de producao.',
      energia: 'Fotografia de instalacao ou plataforma de agencia licenciada; grafico de precos com fonte.',
      geopolitica: 'Fotografia de agencia (cimeira, interveniente) com credito; mapa editorial.'
    };
  }

  central(items) {
    if (items.length === 1) return items[0];
    let best = items[0];
    let bestScore = -1;
    for (const a of items) {
      let s = { alta: 1, media: 0.5, baixa: 0, nao_avaliada: 0.2 }[a.reliability] || 0;
      for (const b of items) if (a !== b) s += this.embedder.cosine(a.vector, b.vector);
      if (s > bestScore) { bestScore = s; best = a; }
    }
    return best;
  }

  compose(topic, items, sources, categoryName, settings) {
    const enriched = items.map((i) => ({ ...i, reliability: (sources[i.sourceId] || {}).reliability, sourceName: (sources[i.sourceId] || {}).name || 'fonte' }));
    const lead = this.central(enriched);
    const entities = [];
    const seen = new Set();
    for (const i of enriched) for (const e of i.entities || []) { const k = Tokenizer.normalize(e.text); if (!seen.has(k)) { seen.add(k); entities.push(e); } }
    const main = entities.find((e) => e.known && e.type !== 'pais') || entities.find((e) => e.known) || entities[0];
    const headline = Text.truncate(lead.title, 120);
    const alternatives = [];
    for (const i of enriched) if (i.id !== lead.id) alternatives.push({ text: Text.truncate(i.title, 120), basis: 'titulo original de ' + i.sourceName });
    if (main) alternatives.push({ text: main.text + ': o que se sabe at\u00e9 agora', basis: 'variante neutra gerada a partir da entidade principal' });
    if (categoryName) alternatives.push({ text: categoryName + ': ' + Text.truncate(lead.title, 90), basis: 'variante com seccao' });
    const base = enriched.map((i) => i.excerpt || i.title).join(' ');
    const summaryText = this.summarizer.summarize(lead.excerpt || lead.title, 2, lead.title) || lead.title;
    const keyFacts = [];
    for (const i of enriched) {
      for (const s of Tokenizer.sentences(i.excerpt || '')) {
        if (/\d/.test(s) || /\b[A-Z][a-z]{3,}/.test(s.slice(1))) {
          const c = this.claims.classify(s, { reliability: i.reliability, type: 'rss' });
          keyFacts.push({ text: Text.truncate(s, 280), source: i.sourceName, url: i.url, claimType: c.type });
        }
      }
    }
    const types = enriched.map((i) => i.claimType);
    const sourceCount = new Set(enriched.map((i) => i.sourceId)).size;
    const questions = [];
    if (sourceCount < 2) questions.push('Existe confirmacao independente? Apenas ' + sourceCount + ' fonte monitorizada reporta este facto.');
    if (!enriched.some((i) => /\d/.test(i.excerpt || ''))) questions.push('Quais sao os numeros, valores ou datas oficiais?');
    if (types.includes('alegacao') || types.includes('nao_verificado')) questions.push('Existe comunicado ou resposta oficial dos visados?');
    if (topic.scope !== 'angola') questions.push('Qual e o impacto concreto em Angola e na regiao?');
    questions.push('Quem sao as fontes primarias (documentos, comunicados, dados) e podem ser consultadas directamente?');
    const keywords = this.summarizer.keywords(base, 6);
    const tags = [...new Set([...entities.filter((e) => e.known).slice(0, 4).map((e) => e.text), ...keywords])].slice(0, 8);
    const structure = this.structures[topic.categorySlug] || this.structures.tecnologia;
    const outline = structure.map((s, n) => (n === 0 ? '## ' : '## ') + s + '\n[A redigir pelo jornalista com base nas fontes abaixo]').join('\n\n');
    return {
      headline,
      alternatives: alternatives.slice(0, 6),
      subtitle: Text.truncate(summaryText, 170),
      summary: Text.truncate(summaryText, 560),
      structure,
      outline,
      keyFacts: keyFacts.slice(0, 8),
      entities: entities.slice(0, 12),
      sources: enriched.map((i) => ({ name: i.sourceName, url: i.url, title: i.title, publishedAt: i.publishedAt, reliability: i.reliability || 'nao_avaliada', claimType: i.claimType })),
      categorySlug: topic.categorySlug,
      scope: topic.scope,
      tags,
      imageRequirements: this.images[topic.categorySlug] || 'Imagem propria ou licenciada; nunca reutilizar fotografias das fontes sem autorizacao.',
      questions,
      verification: { confirmado: types.filter((t) => t === 'confirmado').length, alegacao: types.filter((t) => t === 'alegacao').length, nao_verificado: types.filter((t) => t === 'nao_verificado').length, sourceCount },
      guidelines: settings.get('ia.prompt.estilo', ''),
      warning: 'Rascunho automatico. Nao publicar sem verificacao editorial humana. Nao copiar texto das fontes.'
    };
  }
}

module.exports = DraftComposer;
