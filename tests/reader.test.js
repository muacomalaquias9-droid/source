'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Client } = require('./helpers');
const MockKv = require('./mockKv');

const ROOT = path.resolve(__dirname, '..');
const OWNER = 'suporte@olho.ao';
const PASS = 'Senha-de-teste-9';
const HTML = { Accept: 'text/html' };

async function server(extra) {
  const Bootstrap = require('../server/Bootstrap');
  Object.assign(process.env, { ADMIN_EMAIL: OWNER, ADMIN_SENHA: PASS, HOST: '127.0.0.1', PORT: '0', LOG_NIVEL: 'erro' }, extra);
  const app = new Bootstrap(ROOT);
  await app.build();
  await app.start();
  return { app, base: 'http://127.0.0.1:' + app.s.app.server.address().port };
}

async function client(base) {
  const c = new Client(base);
  await c.refresh();
  return c;
}

async function owner(base) {
  const c = await client(base);
  assert.strictEqual((await c.request('POST', '/api/auth/entrar', { identifier: OWNER, password: PASS })).status, 200);
  await c.refresh();
  return c;
}

async function publish(admin, title) {
  const cats = (await admin.request('GET', '/api/admin/categorias')).json.items;
  const made = await admin.request('POST', '/api/admin/artigos', { title, body: 'Texto da noticia de teste.', categoryId: cats[0].id });
  assert.strictEqual(made.status, 201, made.text);
  const done = await admin.request('POST', '/api/admin/artigos/' + made.json.item.id + '/acao', { action: 'publicar' });
  assert.strictEqual(done.status, 200, done.text);
  return made.json.item;
}

test('leitor cria conta, comenta, reage uma vez, gere e elimina a conta', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'olho-leitor-'));
  const { app, base } = await server({ DATA_DIR: dir });
  try {
    const admin = await owner(base);
    const item = await publish(admin, 'Publicacao para comentar');
    const social = '/api/artigos/' + item.publicId;

    const anon = await client(base);
    assert.strictEqual((await anon.request('GET', social + '/social')).status, 200);
    assert.strictEqual((await anon.request('POST', social + '/reaccao', { type: 'gosto' })).json.total, 1);
    const again = await anon.request('POST', social + '/reaccao', { type: 'amei' });
    assert.strictEqual(again.json.total, 1);
    assert.strictEqual(again.json.mine, 'gosto');
    assert.strictEqual((await anon.request('POST', social + '/comentarios', { text: 'sem conta' })).status, 401);

    const reader = await client(base);
    assert.strictEqual((await reader.request('POST', '/api/leitor/registar', { name: 'Ana', email: OWNER, password: 'abcdefgh123', terms: true })).status, 422);
    assert.strictEqual((await reader.request('POST', '/api/leitor/registar', { name: 'Ana', email: 'ana@example.com', password: 'abcdefgh123' })).status, 422);
    const made = await reader.request('POST', '/api/leitor/registar', { name: 'Ana <script>', email: 'ana@example.com', password: 'abcdefgh123', terms: true });
    assert.strictEqual(made.status, 201, made.text);
    await reader.refresh();
    assert.strictEqual((await reader.request('POST', social + '/comentarios', { text: 'Bom artigo <img>' })).status, 201);
    const seen = (await anon.request('GET', social + '/social')).json;
    assert.strictEqual(seen.comments.length, 1);
    assert.strictEqual(seen.comments[0].removable, false);
    assert.ok(!JSON.stringify(seen).includes('ana@example.com'));

    for (const url of ['/api/admin/painel', '/api/admin/artigos', '/api/admin/utilizadores', '/api/admin/base-dados', '/b/x2']) assert.ok([403, 404].includes((await reader.request('GET', url)).status), url);
    assert.ok(!(await reader.request('GET', '/cordenacao', undefined, HTML)).text.includes('/b/x2'));
    assert.strictEqual((await reader.request('DELETE', '/api/admin/artigos/' + item.id)).status, 403);
    assert.strictEqual((await reader.request('GET', '/conta', undefined, HTML)).status, 200);
    const profile = (await reader.request('GET', '/api/conta')).json.url.split('?')[1];
    const page = await anon.request('GET', '/perfil=?' + profile, undefined, HTML);
    assert.strictEqual(page.status, 200);
    assert.ok(!page.text.includes('<script>') && !page.text.includes('ana@example.com'));

    assert.strictEqual((await reader.request('POST', '/api/leitor/eliminar', { password: 'errada' })).status, 422);
    assert.strictEqual((await reader.request('POST', '/api/leitor/eliminar', { password: 'abcdefgh123' })).status, 200);
    assert.strictEqual(app.s.db.users.count({ role: 'leitor' }), 0);
    assert.strictEqual(app.s.db.comments.count(), 0);

    assert.strictEqual((await admin.request('GET', '/api/admin/base-dados')).json.state.ok, true);
    assert.ok(fs.existsSync(path.join(dir, 'db', 'copia', 'articles.olho')));
    fs.writeFileSync(path.join(dir, 'db', 'articles.olho'), 'estragado');
    assert.strictEqual(app.s.db.storage.read('articles').length, 1);
    assert.strictEqual((await admin.request('DELETE', '/api/admin/artigos/' + item.id)).status, 200);
    assert.strictEqual(app.s.db.reactions.count(), 0);
  } finally {
    await app.stop();
  }
});

test('base remota grava antes de responder e recusa quando nao grava', async () => {
  const kv = new MockKv('tok');
  const url = await kv.start();
  const env = { OLHO_SERVERLESS: '1', OLHO_CHAVE: 'a'.repeat(64), KV_REST_API_URL: url, KV_REST_API_TOKEN: 'tok', SITE_URL: 'http://127.0.0.1', COOKIE_SECURE: '0' };
  const first = await server(env);
  try {
    const admin = await owner(first.base);
    const item = await publish(admin, 'Publicacao remota duravel');
    const second = await server(env);
    assert.strictEqual(second.app.s.db.articles.count({ status: 'publicado' }), 1);
    await second.app.stop();

    const anon = await client(first.base);
    const run = kv.run.bind(kv);
    kv.run = (cmd) => { if (String(cmd[0]).toUpperCase() === 'EVAL') throw new Error('sem escrita'); return run(cmd); };
    const refused = await anon.request('POST', '/api/artigos/' + item.publicId + '/reaccao', { type: 'gosto' });
    assert.strictEqual(refused.status, 503);
    kv.run = run;
  } finally {
    await first.app.stop();
    await kv.stop();
    for (const k of Object.keys(env)) delete process.env[k];
  }
});
