'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const path = require('node:path');
const MockKv = require('./mockKv');
const { Client } = require('./helpers');

const kv = new MockKv('segredo-teste');
const servers = [];

function instance() {
  const file = require.resolve('../api/index.js');
  delete require.cache[file];
  const handler = require(file);
  const server = http.createServer((req, res) => handler(req, res));
  servers.push(server);
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(new Client('http://127.0.0.1:' + server.address().port))));
}

test.before(async () => {
  const url = await kv.start();
  Object.assign(process.env, {
    VERCEL: '1',
    OLHO_CHAVE: 'a'.repeat(64),
    KV_REST_API_URL: url,
    KV_REST_API_TOKEN: 'segredo-teste',
    CRON_SECRET: 'cron-segredo-longo',
    COOKIE_SECURE: '0',
    SITE_URL: 'http://localhost'
  });
});

test.after(async () => {
  for (const s of servers) await new Promise((r) => s.close(r));
  await kv.stop();
  setTimeout(() => process.exit(0), 50).unref();
});

test('paginas, assets, 404 e cabecalhos', async () => {
  const a = await instance();
  for (const p of ['/', '/app', '/ia', '/entrar']) {
    const r = await a.request('GET', p, undefined, { Accept: 'text/html' });
    assert.ok([200, 302].includes(r.status), p + ' ' + r.status);
  }
  const css = await a.request('GET', '/b/app.css');
  assert.strictEqual(css.status, 200);
  assert.ok(css.headers['content-security-policy']);
  assert.strictEqual((await a.request('GET', '/nao-existe-xyz', undefined, { Accept: 'text/html' })).status, 404);
  assert.strictEqual((await a.request('GET', '/api/tempo-real')).status, 204);
});

test('sessoes, registo e dados partilhados entre instancias', async () => {
  const a = await instance();
  const b = await instance();
  const ca = new Client(a.base.href);
  await ca.refresh();
  const login = await ca.request('POST', '/api/auth/entrar', { identifier: 'suporte@olho.ao', password: '1315olho' });
  assert.strictEqual(login.status, 200);
  await ca.refresh();
  const cb = new Client(b.base.href);
  cb.jar = { ...ca.jar };
  const me = await cb.refresh();
  assert.ok(me.user, 'a sessao tem de existir na segunda instancia');
  assert.strictEqual((await cb.request('GET', '/api/admin/painel')).status, 200);
  const cats = (await cb.request('GET', '/api/admin/categorias')).json.items;
  const created = await cb.request('POST', '/api/admin/artigos', { title: 'Artigo serverless', summary: 'Resumo.', bodyText: 'Paragrafo.', categoryId: cats[0].id });
  assert.strictEqual(created.status, 201);
  const seen = await ca.request('GET', '/api/admin/artigos');
  assert.ok(JSON.stringify(seen.json).includes('Artigo serverless'));
  await cb.request('POST', '/api/auth/sair', {});
  await ca.refresh();
  assert.strictEqual((await ca.request('GET', '/api/admin/painel')).status === 200, false);
});

test('registo de leitor visivel na outra instancia', async () => {
  const a = await instance();
  const b = await instance();
  const ca = new Client(a.base.href);
  await ca.refresh();
  const reg = await ca.request('POST', '/api/auth/registar', { name: 'Leitor Serverless', username: 'leitor_sl', email: 'sl@example.com', password: 'Corvo#Azul7Lume' });
  assert.strictEqual(reg.status, 201);
  const cb = new Client(b.base.href);
  await cb.refresh();
  const again = await cb.request('POST', '/api/auth/registar', { name: 'Outro', username: 'leitor_sl', email: 'sl2@example.com', password: 'Corvo#Azul7Lume' });
  assert.notStrictEqual(again.status, 200);
  const l = await cb.request('POST', '/api/auth/entrar', { identifier: 'leitor_sl', password: 'Corvo#Azul7Lume' });
  assert.strictEqual(l.status, 200);
});

test('escritas concorrentes de duas instancias sem perdas', async () => {
  const a = await instance();
  const b = await instance();
  const subs = [];
  const ca = new Client(a.base.href);
  const cb = new Client(b.base.href);
  await Promise.all([ca.refresh(), cb.refresh()]);
  for (let i = 0; i < 6; i++) {
    const c = i % 2 ? ca : cb;
    subs.push(c.request('POST', '/api/newsletter/subscrever', { email: 'conc' + i + '@example.com', consent: true, topics: [] }));
  }
  const res = await Promise.all(subs);
  for (const r of res) assert.strictEqual(r.status, 200, r.text);
  const admin = new Client(a.base.href);
  await admin.refresh();
  await admin.request('POST', '/api/auth/entrar', { identifier: 'suporte@olho.ao', password: '1315olho' });
  await admin.refresh();
  const list = await admin.request('GET', '/api/admin/newsletter/subscritores?limit=100');
  const txt = list.text;
  for (let i = 0; i < 6; i++) assert.ok(txt.includes('conc' + i + '@example.com'), 'perdeu conc' + i + ' ' + txt.slice(0, 300));
});

test('cron protegido', async () => {
  const a = await instance();
  assert.strictEqual((await a.request('GET', '/api/cron/tick')).status, 401);
  assert.strictEqual((await a.request('GET', '/api/cron/tick', undefined, { Authorization: 'Bearer errado' })).status, 401);
  const ok = await a.request('GET', '/api/cron/tick', undefined, { Authorization: 'Bearer cron-segredo-longo' });
  assert.strictEqual(ok.status, 200, ok.text);
  assert.ok(ok.json.ok);
});

test('chave de armazenamento errada falha de forma controlada', async () => {
  const saved = process.env.KV_REST_API_TOKEN;
  process.env.KV_REST_API_TOKEN = 'errado';
  const a = await instance();
  const r = await a.request('GET', '/');
  assert.strictEqual(r.status, 500);
  process.env.KV_REST_API_TOKEN = saved;
});
