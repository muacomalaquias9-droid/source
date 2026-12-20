'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Client } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'olho-e2e-'));
process.env.DATA_DIR = dir;
process.env.PORT = String(20000 + Math.floor(Math.random() * 20000));
process.env.HOST = '127.0.0.1';
const Bootstrap = require('../server/Bootstrap');

let boot;
const adminPassword = '1315olho';
const adminId = 'suporte@olho.ao';

test.before(async () => {
  boot = new Bootstrap(path.resolve(__dirname, '..'));
  await boot.build();
  await boot.start();
});

test.after(async () => {
  await boot.stop();
  fs.rmSync(dir, { recursive: true, force: true });
});

const base = () => 'http://127.0.0.1:' + process.env.PORT;

test('paginas publicas respondem com CSP estrita', async () => {
  const c = new Client(base());
  for (const p of ['/', '/app', '/entrar', '/newsletter', '/sobre', '/sitemap.xml', '/robots.txt', '/rss.xml']) {
    const r = await c.request('GET', p, undefined, { Accept: 'text/html' });
    assert.strictEqual(r.status, 200, p);
  }
  const home = await c.request('GET', '/', undefined, { Accept: 'text/html' });
  assert.match(home.headers['content-security-policy'], /script-src 'self'/);
  assert.ok(!/<script>[^<]/.test(home.text.replace(/application\/ld\+json[\s\S]*?<\/script>/, '')));
});

test('CSRF e Origin sao exigidos', async () => {
  const c = new Client(base());
  assert.strictEqual((await c.request('POST', '/api/auth/entrar', { identifier: 'a', password: 'b' })).status, 403);
  await c.refresh();
  assert.strictEqual((await c.request('POST', '/api/auth/entrar', { identifier: 'a', password: 'b' }, { Origin: 'http://evil.example' })).status, 403);
});

test('base limpa nao tem artigos demo', async () => {
  const c = new Client(base());
  const r = await c.request('GET', '/app', undefined, { Accept: 'text/html' });
  assert.ok(!/class="card__title"/.test(r.text));
});

test('login, permissoes e fluxo editorial', async () => {
  const admin = new Client(base());
  await admin.refresh();
  assert.strictEqual((await admin.request('POST', '/api/auth/entrar', { identifier: adminId, password: 'errada' })).status, 401);
  assert.strictEqual((await admin.request('POST', '/api/auth/entrar', { identifier: adminId, password: adminPassword })).status, 200);
  await admin.refresh();
  const cats = (await admin.request('GET', '/api/admin/categorias')).json.items;
  const created = await admin.request('POST', '/api/admin/artigos', { title: 'Artigo de teste <b>x</b>', summary: 'Resumo.', bodyText: 'Paragrafo.', categoryId: cats[0].id });
  assert.strictEqual(created.status, 201);
  const id = created.json.item.id;
  const pub = await admin.request('POST', '/api/admin/artigos/' + id + '/acao', { action: 'publicar' });
  assert.notStrictEqual(pub.status, 200, 'nao publica sem passar pela revisao');
  for (const a of ['submeter', 'aprovar', 'publicar']) assert.strictEqual((await admin.request('POST', '/api/admin/artigos/' + id + '/acao', { action: a })).status, 200);
  const reader = new Client(base());
  await reader.refresh();
  const reg = await reader.request('POST', '/api/auth/registar', { name: 'Leitor Teste', username: 'leitor_t', email: 'leitor@example.com', password: 'Corvo#Azul7Lume' });
  assert.strictEqual(reg.status, 201);
  await reader.refresh();
  assert.strictEqual((await reader.request('GET', '/api/admin/painel')).status, 403);
  const page = await reader.request('GET', '/pagina=?' + created.json.item.publicId, undefined, { Accept: 'text/html' });
  assert.strictEqual(page.status, 200);
  assert.ok(!page.text.includes('<b>x</b>'));
});

test('chat da IA responde e admite quando nao sabe', async () => {
  const c = new Client(base());
  await c.refresh();
  const known = await c.request('POST', '/api/ia/chat', { message: 'O que e phishing?' }, { Accept: 'text/event-stream' });
  assert.match(known.text, /event: fim/);
  const unknown = await c.request('POST', '/api/ia/chat', { message: 'Quem ganhou o xadrez ontem?', web: false }, { Accept: 'text/event-stream' });
  assert.match(unknown.text, /"answered":false/);
});

test('newsletter sem SMTP nao finge envio', async () => {
  const c = new Client(base());
  await c.refresh();
  const r = await c.request('POST', '/api/newsletter/subscrever', { email: 'x@example.com', consent: true, topics: [] });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.mailConfigured, false);
});
