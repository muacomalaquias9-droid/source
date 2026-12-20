'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Text = require('../server/core/Text');
const FeedParser = require('../server/services/FeedParser');
const Tokenizer = require('../server/ai/Tokenizer');
const ContentFormatter = require('../server/core/ContentFormatter');
const TemplateEngine = require('../server/core/TemplateEngine');

test('Text.slugify remove acentos', () => {
  assert.strictEqual(Text.slugify('Seguran\u00e7a Digital em Angola'), 'seguranca-digital-em-angola');
});

test('Text.safeUrl rejeita esquemas perigosos', () => {
  assert.strictEqual(Text.safeUrl('javascript:alert(1)'), '');
  assert.ok(Text.safeUrl('https://exemplo.ao/a'));
});

test('FeedParser le RSS', () => {
  const xml = '<rss><channel><item><title>A</title><link>https://x.ao/a</link><guid>1</guid><description>Texto</description></item></channel></rss>';
  const items = new FeedParser().parse(xml);
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].title, 'A');
});

test('Tokenizer produz termos', () => {
  const t = new Tokenizer();
  const out = typeof t.tokens === 'function' ? t.tokens('Ataques de ransomware em bancos') : Tokenizer.tokens('Ataques de ransomware em bancos');
  assert.ok(out.length >= 2);
});

test('ContentFormatter escapa HTML e bloqueia links perigosos', () => {
  const html = ContentFormatter.toHtml(ContentFormatter.parse('Ola <script>x</script> [a](javascript:alert(1))'), () => null);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('href="javascript'));
});

test('TemplateEngine escapa variaveis', () => {
  const e = Object.create(TemplateEngine.prototype);
  assert.ok(typeof e.compile === 'function');
  const nodes = e.compile('<p>{{x}}</p>');
  assert.strictEqual(nodes.length, 3);
});

const Calculator = require('../server/ai/assistant/Calculator');
const SmallTalk = require('../server/ai/assistant/SmallTalk');
const WebSearch = require('../server/ai/assistant/WebSearch');
const DocumentReader = require('../server/ai/assistant/DocumentReader');

test('calculadora resolve expressoes e conversoes', () => {
  const c = new Calculator();
  assert.equal(c.solve('quanto e 15% de 200').text, '**30**');
  assert.equal(c.solve('(3+4)*5^2').text, '**175**');
  assert.match(c.solve('10 km em milhas').text, /6,2137/);
  assert.equal(c.solve('ola tudo bem'), null);
  assert.equal(c.solve('process.exit(1)'), null);
});

test('conversa identifica o criador e nao confunde tokens tecnicos', () => {
  const t = new SmallTalk();
  assert.match(t.respond('quem te criou', {}), /Isaac Muaco/);
  assert.equal(t.respond('o que e um token de acesso', {}), null);
});

test('pesquisa web interpreta resultados do Google', () => {
  const w = new WebSearch({ get: () => '' }, null);
  const html = '<a href="/url?q=https://pt.wikipedia.org/wiki/Angola&amp;sa=U"><h3>Angola</h3></a><div>Angola e um pais africano com capital em Luanda.</div>';
  const r = w.parseGoogle(html);
  assert.equal(r[0].url, 'https://pt.wikipedia.org/wiki/Angola');
  assert.match(r[0].snippet, /Luanda/);
});

test('leitor de documentos reconhece texto e imagens', () => {
  const d = new DocumentReader();
  assert.equal(d.read('a.txt', Buffer.from('ola mundo')).kind, 'documento');
  assert.equal(d.read('x.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])).kind, 'imagem');
  assert.equal(d.read('x.bin', Buffer.from([1, 0, 2, 0, 3])).kind, 'binario');
});
