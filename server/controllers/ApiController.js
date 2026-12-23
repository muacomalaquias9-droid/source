'use strict';
const BaseController = require('./BaseController');
const Text = require('../core/Text');
const Tokenizer = require('../ai/Tokenizer');
const { ValidationError } = require('../core/Errors');

class ApiController extends BaseController {
  register(r) {
    const s = this.s;
    const manage = this.need('definicoes.gerir');
    r.get('/api/v1/modelo', (ctx) => this.info(ctx));
    r.post('/api/v1/chat', async (ctx) => this.chat(ctx));
    r.get('/api/admin/api/chaves', manage, (ctx) => this.ok(ctx, { items: s.apiKeys.list(), base: s.config.get('SITE_URL', '') }));
    r.post('/api/admin/api/chaves', manage, (ctx) => this.ok(ctx, s.apiKeys.create(ctx, ctx.body.name), 201));
    r.patch('/api/admin/api/chaves/:id', manage, (ctx) => this.ok(ctx, { item: s.apiKeys.setActive(ctx, ctx.params.id, !!ctx.body.active) }));
    r.delete('/api/admin/api/chaves/:id', manage, (ctx) => { s.apiKeys.remove(ctx, ctx.params.id); this.ok(ctx, {}); });
    r.post('/api/admin/ia/testar', this.need('ia.ver'), async (ctx) => this.test(ctx));
    r.post('/api/admin/ia/conhecimento/importar', this.need('ia.rever'), (ctx) => this.bulk(ctx));
  }

  info(ctx) {
    this.ok(ctx, { model: 'olho-1.0', name: 'OLHO 1.0', creator: 'Isaac Muaco', engine: 'motor proprio O OLHO (NLP local, sem APIs de IA de terceiros)', endpoints: { chat: 'POST /api/v1/chat' }, languages: ['pt', 'en', 'es', 'fr'] });
  }

  turns(list) {
    return (Array.isArray(list) ? list : []).slice(-10).map((m) => ({ role: m && (m.role === 'assistant' || m.role === 'assistente') ? 'assistente' : 'utilizador', text: Text.clean(m && m.content !== undefined ? m.content : m && m.text, 2000) })).filter((m) => m.text);
  }

  async chat(ctx) {
    this.s.apiKeys.authenticate(ctx);
    const text = Text.clean(ctx.body.message, 2000);
    if (!text) throw new ValidationError({ message: 'o campo message e obrigatorio' });
    const lang = ['pt', 'en', 'es', 'fr'].includes(ctx.body.lang) ? ctx.body.lang : 'pt';
    const a = await this.s.assistant.respond({ text, lang, history: this.turns(ctx.body.history), docs: [], attachments: [], userName: '', web: ctx.body.web !== false });
    this.ok(ctx, { model: 'olho-1.0', reply: a.text, intent: a.intent || '', confidence: a.confidence || 0, sources: (a.refs || []).filter((x) => x.url || x.title).slice(0, 6).map((x) => ({ title: x.title, url: x.url || '' })) });
  }

  async test(ctx) {
    const text = Text.clean(ctx.body.message, 1000);
    if (!text) throw new ValidationError({ message: 'escreva uma pergunta' });
    const a = await this.s.assistant.respond({ text, lang: 'pt', history: [], docs: [], attachments: [], userName: '', web: !!ctx.body.web });
    this.ok(ctx, { reply: a.text, intent: a.intent || '', answered: !!a.answered });
  }

  bulk(ctx) {
    const items = Array.isArray(ctx.body.items) ? ctx.body.items.slice(0, 200) : [];
    if (!items.length) throw new ValidationError({ items: 'envie uma lista de pares pergunta/resposta' });
    let n = 0;
    for (const it of items) {
      const title = Text.clean(it && it.title, 200);
      const body = Text.multiline(it && (it.answer !== undefined ? it.answer : it.body), 2400);
      if (!title || !body) continue;
      const row = this.s.db.knowledge.insert({ title: title.slice(0, 140), answer: body, language: 'pt', keywords: [...new Set(Tokenizer.tokens(Tokenizer.normalize(title)))].slice(0, 12), author: 'treino manual' });
      this.s.ia.indexKnowledge(row);
      n++;
    }
    this.s.audit.record(ctx, 'ia.conhecimento.importar', String(n));
    this.ok(ctx, { imported: n }, 201);
  }
}

module.exports = ApiController;
