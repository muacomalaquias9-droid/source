'use strict';
const BlobStore = require('../db/BlobStore');
const BaseController = require('./BaseController');
const Text = require('../core/Text');
const Tokenizer = require('../ai/Tokenizer');
const { ValidationError, AppError } = require('../core/Errors');

class ChatController extends BaseController {
  register(r) {
    r.post('/api/ia/chat', (ctx) => this.chat(ctx));
    r.post('/api/ia/anexo', (ctx) => this.upload(ctx));
    r.get('/api/ia/anexo/:id', (ctx) => this.file(ctx));
    r.post('/api/ia/feedback', (ctx) => this.feedback(ctx));
    r.get('/api/ia/conversas', this.user, (ctx) => this.list(ctx));
    r.get('/api/ia/conversa/:key', (ctx) => this.open(ctx));
    r.patch('/api/ia/conversa/:key', (ctx) => this.rename(ctx));
    r.delete('/api/ia/conversa/:key', (ctx) => this.remove(ctx));
  }

  get blobs() {
    if (!this.store) this.store = BlobStore.create(this.s.config, this.s.kv, 'anexos');
    return this.store;
  }

  newKey() {
    return this.s.vault.token(12).toLowerCase().replace(/[^a-z0-9]/g, 'x');
  }

  validKey(value) {
    return /^[a-z0-9]{10,40}$/.test(String(value || ''));
  }

  access(ctx, key, strict) {
    const conv = this.validKey(key) ? this.s.db.conversations.byUnique('key', key) : null;
    if (!conv) return null;
    if (conv.userId && (!ctx.user || ctx.user.id !== conv.userId)) {
      if (strict) throw new AppError(404, 'nao_encontrado', 'Conversa nao encontrada');
      return null;
    }
    return conv;
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  messageView(m) {
    const files = (m.attachments || []).map((id) => this.s.db.attachments.peek(id)).filter(Boolean).map((a) => ({ id: a.id, name: a.name, kind: a.kind, bytes: a.bytes }));
    return { id: m.id, role: m.role, text: m.text, refs: m.refs || [], files, feedback: m.feedback || 0, at: m.createdAt };
  }

  async upload(ctx) {
    ctx.limit('ia-anexo', 24, 60000);
    const name = Text.clean(String(ctx.query.nome || 'ficheiro'), 120).replace(/[\\/]/g, '_') || 'ficheiro';
    const buf = await ctx.readRaw((this.s.config.serverless ? 4 : 8) * 1024 * 1024);
    if (!buf.length) throw new ValidationError({ message: 'ficheiro vazio' });
    const info = this.s.documents.read(name, buf);
    const row = this.s.db.attachments.insert({ userId: ctx.user ? ctx.user.id : '', name, kind: info.kind, mime: info.mime, bytes: buf.length, text: info.text });
    if (info.kind === 'imagem') {
      if (buf.length > 5 * 1024 * 1024) { this.s.db.attachments.remove(row.id); throw new ValidationError({ message: 'imagem demasiado grande (maximo 5 MB)' }); }
      const stored = this.s.vault.token(16).toLowerCase().replace(/[^a-z0-9]/g, 'x') + '.bin';
      await this.blobs.put(stored, buf);
      this.s.db.attachments.update(row.id, { storedName: stored });
    }
    this.ok(ctx, { file: { id: row.id, name: row.name, kind: row.kind, bytes: row.bytes, words: info.text ? Text.words(info.text) : 0 } });
  }

  async file(ctx) {
    const a = this.s.db.attachments.peek(ctx.params.id);
    if (!a || a.kind !== 'imagem' || !a.storedName) throw new AppError(404, 'nao_encontrado', 'Nao encontrado');
    if (a.userId && (!ctx.user || ctx.user.id !== a.userId)) throw new AppError(404, 'nao_encontrado', 'Nao encontrado');
    const data = await this.blobs.get(a.storedName);
    if (!data) throw new AppError(404, 'nao_encontrado', 'Nao encontrado');
    ctx.send(200, { 'Content-Type': a.mime, 'Cache-Control': 'private, max-age=3600', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff' }, data);
  }

  async chat(ctx) {
    ctx.limit('chat', 600, 60000);
    const text = Text.multiline(ctx.body.message, 4000);
    const ids = Array.isArray(ctx.body.attachments) ? ctx.body.attachments.slice(0, 5).map(String) : [];
    const { db, assistant, authz } = this.s;
    const fresh = ids.map((id) => db.attachments.peek(id)).filter((a) => a && !a.messageId && (!a.userId || (ctx.user && a.userId === ctx.user.id)));
    if (text.length < 1 && !fresh.length) throw new ValidationError({ message: 'escreva uma mensagem' });
    let conv = this.access(ctx, ctx.body.conversation, false);
    if (!conv) conv = db.conversations.insert({ key: this.newKey(), userId: ctx.user ? ctx.user.id : '', title: Text.truncate(text || (fresh[0] && fresh[0].name) || 'Nova conversa', 48) });
    const history = db.chats.find({ conversation: conv.key }, { sort: 'createdAt' }).slice(-8);
    const docs = db.attachments.find({ conversation: conv.key, kind: 'documento' }, { sort: 'createdAt' }).slice(-3);
    const lang = ctx.body.lang && this.s.translations.codes().includes(ctx.body.lang) ? ctx.body.lang : ctx.lang;
    const detected = Tokenizer.detectLanguage(text);
    const replyLang = this.s.chat.say.supports(lang) ? (['pt', 'en', 'es', 'fr'].includes(detected) && detected !== 'pt' && text.length > 25 ? detected : lang) : 'en';
    const mine = db.chats.insert({ conversation: conv.key, userId: ctx.user ? ctx.user.id : '', role: 'utilizador', text: text || '(anexo)', lang: replyLang, attachments: fresh.map((a) => a.id) });
    fresh.forEach((a) => db.attachments.update(a.id, { conversation: conv.key, messageId: mine.id }));
    ctx.sent = true;
    const res = ctx.res;
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    const send = (event, data) => { if (!res.destroyed) res.write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n'); };
    send('inicio', { conversation: conv.key, title: conv.title, mine: mine.id });
    let answer;
    try {
      answer = await assistant.respond({ text: text || 'resume', lang: replyLang, staff: !!ctx.user && authz.isStaff(ctx.user), history, docs, attachments: fresh, userName: ctx.user ? ctx.user.name : '', web: ctx.body.web !== false, onState: (s) => send('estado', { s }) });
    } catch (e) {
      this.s.logger.error('ia.chat', e.message);
      answer = { intent: 'erro', text: 'Ocorreu um erro ao preparar a resposta. Tenta outra vez.', refs: [], confidence: 0, answered: false };
    }
    const saved = db.chats.insert({ conversation: conv.key, userId: ctx.user ? ctx.user.id : '', role: 'ia', text: answer.text, lang: replyLang, intent: answer.intent, confidence: answer.confidence, refs: answer.refs || [], answered: answer.answered });
    db.conversations.update(conv.id, { messages: (conv.messages || 0) + 2 });
    send('meta', { id: saved.id });
    const words = answer.text.split(/(\s+)/);
    const delay = answer.text.length > 900 ? 6 : 15;
    let buffer = '';
    for (let i = 0; i < words.length; i++) {
      buffer += words[i];
      if (i % 4 === 3 || i === words.length - 1) { send('texto', { t: buffer }); buffer = ''; await this.sleep(delay); }
      if (res.destroyed) return;
    }
    send('fim', { refs: answer.refs || [], confidence: answer.confidence, answered: answer.answered, id: saved.id });
    res.end();
  }

  feedback(ctx) {
    const id = String(ctx.body.id || '');
    const value = Number(ctx.body.value) > 0 ? 1 : -1;
    const m = this.s.db.chats.peek(id);
    if (!m || m.role !== 'ia') return this.ok(ctx, {});
    this.s.db.chats.update(id, { feedback: value });
    if (value > 0 && m.intent === 'web') this.learn(m);
    this.ok(ctx, {});
  }

  learn(m) {
    const { db, ia } = this.s;
    const thread = db.chats.find({ conversation: m.conversation }, { sort: 'createdAt' });
    const at = thread.findIndex((x) => x.id === m.id);
    const q = at > 0 ? thread[at - 1] : null;
    if (!q || q.role !== 'utilizador') return;
    const title = Text.truncate(this.s.assistant.chat.cleanQuery(Tokenizer.normalize(q.text)) || q.text, 120);
    if (title.length < 4 || db.knowledge.find({ title }).length) return;
    const answer = m.text.split('\n\nMais resultados:')[0].split('\n\nNo O OLHO tamb')[0].slice(0, 2300);
    const entry = db.knowledge.insert({ title, answer, keywords: [...new Set(Tokenizer.tokens(q.text))].slice(0, 12), language: m.lang || 'pt', author: 'aprendizagem da IA' });
    ia.indexKnowledge(entry);
  }

  list(ctx) {
    const items = this.s.db.conversations.find({ userId: ctx.user.id }, { sort: '-updatedAt', limit: 100 }).map((c) => ({ key: c.key, title: c.title, at: c.updatedAt }));
    this.ok(ctx, { items });
  }

  open(ctx) {
    const conv = this.access(ctx, ctx.params.key, true);
    const items = this.s.db.chats.find({ conversation: conv.key }, { sort: 'createdAt', limit: 200 }).map((m) => this.messageView(m));
    this.ok(ctx, { key: conv.key, title: conv.title, items });
  }

  rename(ctx) {
    const conv = this.access(ctx, ctx.params.key, true);
    const title = Text.clean(ctx.body.title, 80);
    if (title.length < 1) throw new ValidationError({ message: 'titulo invalido' });
    this.s.db.conversations.update(conv.id, { title });
    this.ok(ctx, { title });
  }

  async remove(ctx) {
    const conv = this.access(ctx, ctx.params.key, true);
    const { db } = this.s;
    for (const a of db.attachments.find({ conversation: conv.key })) {
      if (a.storedName) { try { await this.blobs.delete(a.storedName); } catch (e) { /* ignorado */ } }
      db.attachments.remove(a.id);
    }
    for (const m of db.chats.find({ conversation: conv.key })) db.chats.remove(m.id);
    db.conversations.remove(conv.id);
    this.ok(ctx, {});
  }
}

module.exports = ChatController;
