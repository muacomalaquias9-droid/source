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
process.env.ADMIN_EMAIL = 'suporte@olho.ao';
process.env.ADMIN_SENHA = 'Senha-de-teste-9';
const Bootstrap = require('../server/Bootstrap');

let boot;
const adminPassword = 'Senha-de-teste-9';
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
  for (const p of ['/', '/newsletter', '/sobre', '/videos', '/noticias', '/publicidade', '/privacidade', '/termos-de-uso', '/cookies', '/contacto', '/politica-editorial', '/mapa-do-site', '/sitemap.xml', '/robots.txt', '/rss.xml']) {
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
  const r = await c.request('GET', '/', undefined, { Accept: 'text/html' });
  assert.ok(!/class="c__t"/.test(r.text));
  assert.ok(r.text.includes('data-ck-banner'));
  assert.ok(!/ style="/.test(r.text));
  assert.strictEqual((await c.request('GET', '/app', undefined, { Accept: 'text/html' })).status, 302);
  assert.strictEqual((await c.request('GET', '/registar', undefined, { Accept: 'text/html' })).status, 404);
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
  assert.strictEqual((await admin.request('POST', '/api/admin/artigos/' + id + '/acao', { action: 'publicar' })).status, 200);
  const reader = new Client(base());
  await reader.refresh();
  assert.strictEqual((await reader.request('POST', '/api/auth/registar', { name: 'x', username: 'xx', email: 'x@example.com', password: 'Corvo#Azul7Lume' })).status, 404);
  assert.strictEqual((await reader.request('POST', '/api/auth/entrar', { identifier: 'outro@example.com', password: adminPassword })).status, 401);
  assert.strictEqual((await reader.request('GET', '/api/admin/painel')).status, 401);
  const home = await reader.request('GET', '/', undefined, { Accept: 'text/html' });
  assert.ok(home.text.includes('class="c__t"'));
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

test('palavra-passe do administrador nao fica na base de dados', async () => {
  const users = boot.s.db.users.find({});
  assert.ok(users.length >= 1);
  for (const u of users) assert.strictEqual(u.passwordHash, '!');
  assert.ok(!JSON.stringify(users).includes(adminPassword));
});

test('video, remocao de publicacao e artigo com video', async () => {
  const admin = new Client(base());
  await admin.refresh();
  await admin.request('POST', '/api/auth/entrar', { identifier: adminId, password: adminPassword });
  await admin.refresh();
  const cats = (await admin.request('GET', '/api/admin/categorias')).json.items;
  const bad = await admin.request('POST', '/api/admin/artigos', { title: 'Video mau', summary: 'x', bodyText: 'y', categoryId: cats[0].id, videoUrl: 'http://evil.example/a.mp4' });
  assert.strictEqual(bad.status, 422);
  const ok = await admin.request('POST', '/api/admin/artigos', { title: 'Video bom', summary: 'Resumo.', bodyText: 'Texto.', categoryId: cats[0].id, kind: 'video', videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  assert.strictEqual(ok.status, 201, ok.text);
  const id = ok.json.item.id;
  assert.strictEqual((await admin.request('POST', '/api/admin/artigos/' + id + '/acao', { action: 'publicar' })).status, 200);
  const page = await admin.request('GET', '/pagina=?' + ok.json.item.publicId, undefined, { Accept: 'text/html' });
  assert.ok(page.text.includes('youtube-nocookie.com/embed/dQw4w9WgXcQ'));
  assert.ok(page.text.includes('data-video-accept'));
  const list = await admin.request('GET', '/videos', undefined, { Accept: 'text/html' });
  assert.ok(list.text.includes('Video bom'));
  const del = await admin.request('DELETE', '/api/admin/artigos/' + id);
  assert.strictEqual(del.status, 200, del.text);
  assert.strictEqual((await admin.request('GET', '/pagina=?' + ok.json.item.publicId, undefined, { Accept: 'text/html' })).status, 404);
});

test('rota oculta, ficheiros do painel protegidos, equipa, blocos e pre-visualizacao', async () => {
  const anon = new Client(base());
  await anon.refresh();
  for (const p of ['/admin', '/js/admin/App.js', '/css/admin.css', '/b/x1', '/b/x2', '/package.json', '/vercel.json', '/.env', '/index.html', '/package-lock.json', '/server/index.js', '/b/m1.js']) assert.strictEqual((await anon.request('GET', p, undefined, { Accept: 'text/html' })).status, 404, p);
  const gate = await anon.request('GET', '/cordenacao', undefined, { Accept: 'text/html' });
  assert.strictEqual(gate.status, 200);
  assert.ok(gate.text.includes('data-form="login"') && !gate.text.includes('/b/x2'));
  assert.ok(!(await anon.request('GET', '/robots.txt')).text.includes('cordenacao'));

  const admin = new Client(base());
  await admin.refresh();
  await admin.request('POST', '/api/auth/entrar', { identifier: adminId, password: adminPassword });
  await admin.refresh();
  assert.strictEqual((await admin.request('GET', '/b/x2')).status, 200);
  assert.strictEqual((await admin.request('GET', '/cordenacao/equipa', undefined, { Accept: 'text/html' })).status, 200);

  const weak = await admin.request('POST', '/api/admin/utilizadores', { email: 'mod@example.com', password: '123', role: 'moderador' });
  assert.strictEqual(weak.status, 422);
  const inv = await admin.request('POST', '/api/admin/utilizadores', { email: 'mod@example.com', name: 'Moderadora', password: 'Palavra-forte-2026!', role: 'moderador' });
  assert.strictEqual(inv.status, 201, inv.text);

  const mod = new Client(base());
  await mod.refresh();
  assert.strictEqual((await mod.request('POST', '/api/auth/entrar', { identifier: 'mod@example.com', password: 'errada' })).status, 401);
  assert.strictEqual((await mod.request('POST', '/api/auth/entrar', { identifier: 'mod@example.com', password: 'Palavra-forte-2026!' })).status, 200);
  await mod.refresh();
  assert.strictEqual((await mod.request('GET', '/api/admin/backups')).status, 403);
  assert.strictEqual((await mod.request('GET', '/api/admin/utilizadores')).status, 403);
  assert.strictEqual((await mod.request('GET', '/api/admin/painel')).status, 200);

  const cats = (await admin.request('GET', '/api/admin/categorias')).json.items;
  const blocks = [{ t: 'lead', x: 'Abertura da noticia.' }, { t: 'h2', x: 'Um titulo' }, { t: 'p', x: 'Texto com **negrito**.' }, { t: 'ol', items: ['um', 'dois'] }, { t: 'box', x: 'Nota importante' }, { t: 'hr' }, { t: 'quote', x: 'Citacao', by: 'Alguem' }, { t: 'script', x: '<script>' }];
  const mk = await mod.request('POST', '/api/admin/artigos', { title: 'Noticia em blocos', summary: 'Resumo da noticia.', blocks, categoryId: cats[0].id, journal: 'revista', frame: 'dupla' });
  assert.strictEqual(mk.status, 201, mk.text);
  assert.strictEqual(mk.json.item.body.length, 7);
  assert.strictEqual(mk.json.item.journal, 'revista');
  const pv = await mod.request('POST', '/api/admin/artigos/previa', { title: 'Previa da noticia', summary: 'Resumo.', blocks, categoryId: cats[0].id, journal: 'tabloide', frame: 'destaque' });
  assert.strictEqual(pv.status, 200, pv.text);
  assert.ok(pv.json.article.includes('art--tabloide') && pv.json.article.includes('class="caixa"') && pv.json.feed.includes('frm--destaque'));
  assert.ok(!pv.json.article.includes('<script'));

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const ids = [];
  for (let i = 0; i < 6; i++) {
    const copy = Buffer.concat([png, Buffer.from([i])]);
    const up = await mod.request('POST', '/api/admin/media/carregar?tipo=imagem', copy, { 'Content-Type': 'image/png', 'X-Nome': 'a' + i + '.png' });
    if (up.status === 201) ids.push(up.json.item.id);
  }
  if (ids.length === 6) {
    const many = await mod.request('POST', '/api/admin/artigos', { title: 'Demasiadas imagens', summary: 'Resumo.', blocks: ids.map((id) => ({ t: 'img', id, x: '' })), categoryId: cats[0].id });
    assert.strictEqual(many.status, 422, many.text);
  }
});

test('API propria: chaves, chat v1 e treino em massa', async () => {
  const admin = new Client(base());
  await admin.refresh();
  await admin.request('POST', '/api/auth/entrar', { identifier: adminId, password: adminPassword });
  await admin.refresh();
  const none = new Client(base());
  assert.strictEqual((await none.request('POST', '/api/v1/chat', { message: 'ola' })).status, 401);
  const k = await admin.request('POST', '/api/admin/api/chaves', { name: 'teste' });
  assert.strictEqual(k.status, 201, k.text);
  const key = k.json.key;
  assert.ok(key.startsWith('olho_'));
  const h = { Authorization: 'Bearer ' + key };
  const r = await none.request('POST', '/api/v1/chat', { message: 'Qual é a capital de Angola?', web: false }, h);
  assert.strictEqual(r.status, 200, r.text);
  assert.ok(r.json.reply.includes('Luanda') && r.json.model === 'olho-1.0');
  const imp = await admin.request('POST', '/api/admin/ia/conhecimento/importar', { items: [{ title: 'Qual é o prato nacional da empresa Zorbax?', answer: 'O prato nacional da Zorbax é a funge de bombó.' }] });
  assert.strictEqual(imp.status, 201, imp.text);
  const t = await none.request('POST', '/api/v1/chat', { message: 'qual é o prato nacional da Zorbax', web: false }, h);
  assert.ok(t.json.reply.includes('funge'), t.text);
  assert.strictEqual((await admin.request('PATCH', '/api/admin/api/chaves/' + k.json.item.id, { active: false })).status, 200);
  assert.strictEqual((await none.request('POST', '/api/v1/chat', { message: 'ola' }, h)).status, 401);
  assert.strictEqual((await none.request('GET', '/api/v1/modelo')).status, 200);
});
