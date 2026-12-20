'use strict';
const fs = require('node:fs');
const path = require('node:path');
const trans = require('./translations');
const knowledge = require('./knowledge');

class Seeder {
  constructor(s) {
    this.s = s;
    this.categories = [
      ['seguranca-digital', 'Seguran\u00e7a Digital e Ciberseguran\u00e7a', 'Incidentes, amea\u00e7as, vulnerabilidades e defesa.', 'escudo', '#12b5a6', 'ciber', { en: ['Digital Security and Cybersecurity', 'Incidents, threats, vulnerabilities and defence.'], es: ['Seguridad Digital y Ciberseguridad', 'Incidentes, amenazas y defensa.'], fr: ['S\u00e9curit\u00e9 num\u00e9rique et cybers\u00e9curit\u00e9', 'Incidents, menaces et d\u00e9fense.'] }],
      ['inteligencia-artificial', 'Intelig\u00eancia Artificial', 'Modelos, aplica\u00e7\u00f5es, riscos e regula\u00e7\u00e3o da IA.', 'chip', '#7c5cff', 'ia', { en: ['Artificial Intelligence', 'Models, applications, risks and regulation.'], es: ['Inteligencia Artificial', 'Modelos, aplicaciones y riesgos.'], fr: ['Intelligence artificielle', 'Mod\u00e8les, applications et risques.'] }],
      ['direito-digital', 'Direito Digital e Protec\u00e7\u00e3o de Dados', 'Leis, privacidade, conformidade e jurisprud\u00eancia.', 'balanca', '#f2a516', 'direito', { en: ['Digital Law and Data Protection', 'Laws, privacy and compliance.'], es: ['Derecho Digital y Protecci\u00f3n de Datos', 'Leyes y privacidad.'], fr: ['Droit num\u00e9rique et protection des donn\u00e9es', 'Lois et vie priv\u00e9e.'] }],
      ['tecnologia', 'Tecnologia e Inova\u00e7\u00e3o', 'Produtos, infraestruturas, startups e telecomunica\u00e7\u00f5es.', 'chip', '#0e7cff', 'tecnologia', { en: ['Technology and Innovation', 'Products, infrastructure, startups and telecoms.'], es: ['Tecnolog\u00eda e Innovaci\u00f3n', 'Productos e infraestructuras.'], fr: ['Technologie et innovation', 'Produits et infrastructures.'] }],
      ['mineracao', 'Minera\u00e7\u00e3o e Recursos Minerais', 'Diamantes, minerais cr\u00edticos, projetos e mercados.', 'picareta', '#d6753c', 'mineracao', { en: ['Mining and Mineral Resources', 'Diamonds, critical minerals and markets.'], es: ['Miner\u00eda y Recursos Minerales', 'Diamantes y minerales cr\u00edticos.'], fr: ['Mines et ressources min\u00e9rales', 'Diamants et min\u00e9raux critiques.'] }],
      ['energia', 'Petr\u00f3leo, G\u00e1s e Energia', 'Produ\u00e7\u00e3o, pre\u00e7os, renov\u00e1veis e pol\u00edtica energ\u00e9tica.', 'chama', '#f2a516', 'energia', { en: ['Oil, Gas and Energy', 'Production, prices and renewables.'], es: ['Petr\u00f3leo, Gas y Energ\u00eda', 'Producci\u00f3n y precios.'], fr: ['P\u00e9trole, gaz et \u00e9nergie', 'Production et prix.'] }],
      ['geopolitica', 'Geopol\u00edtica e Rela\u00e7\u00f5es Internacionais', 'Diplomacia, organiza\u00e7\u00f5es e poder no mundo.', 'globo', '#2fa84f', 'geopolitica', { en: ['Geopolitics and International Relations', 'Diplomacy, organisations and power.'], es: ['Geopol\u00edtica y Relaciones Internacionales', 'Diplomacia y poder.'], fr: ['G\u00e9opolitique et relations internationales', 'Diplomatie et pouvoir.'] }]
    ];
    this.sources = [
      ['Angop', 'https://www.angop.ao', '', 'Angola', 'pt', '', 'rss', 'media'],
      ['Jornal de Angola', 'https://www.jornaldeangola.ao', '', 'Angola', 'pt', '', 'rss', 'media'],
      ['The Hacker News', 'https://thehackernews.com', 'https://feeds.feedburner.com/TheHackersNews', 'Internacional', 'en', 'seguranca-digital', 'rss', 'media'],
      ['Krebs on Security', 'https://krebsonsecurity.com', 'https://krebsonsecurity.com/feed/', 'Internacional', 'en', 'seguranca-digital', 'rss', 'alta'],
      ['BleepingComputer', 'https://www.bleepingcomputer.com', 'https://www.bleepingcomputer.com/feed/', 'Internacional', 'en', 'seguranca-digital', 'rss', 'media'],
      ['The Verge', 'https://www.theverge.com', 'https://www.theverge.com/rss/index.xml', 'Internacional', 'en', 'tecnologia', 'rss', 'media']
    ];
  }

  run() {
    const { db, vault, hasher } = this.s;
    if (!db.categories.count()) {
      this.categories.forEach(([slug, name, description, icon, color, theme, tr], i) => db.categories.insert({ slug, name, description, icon, color, theme, order: i, translations: Object.fromEntries(Object.entries(tr).map(([l, v]) => [l, { name: v[0], description: v[1] }])) }));
    }
    for (const t of trans.translations) {
      if (!db.translations.byUnique('ref', t.lang + '|' + t.key)) db.translations.insert({ ref: t.lang + '|' + t.key, ...t });
    }
    this.s.translations.reload();
    if (!db.knowledge.count()) for (const [title, slug, kw, answer] of knowledge) db.knowledge.insert({ title, categorySlug: slug, keywords: kw.split(' '), answer, language: 'pt' });
    if (!db.sources.count()) for (const [name, url, feedUrl, country, language, category, type, reliability] of this.sources) db.sources.insert({ name, url, feedUrl, country, language, category, type, reliability, active: false, notes: 'Fonte sugerida. Confirme os termos de utilizacao do feed e teste a ligacao antes de ativar.' });
    return this.users().then(() => this.content());
  }

  async users() {
    const { db, vault, hasher, ids, config } = this.s;
    if (!db.users.byUnique('username', 'redacao')) {
      const hash = await hasher.hash(vault.token(24) + 'Aa1!');
      db.users.insert({ publicId: ids.next('users', 'publicId', 6), email: 'redacao@oolho.local', name: 'Reda\u00e7\u00e3o O OLHO', username: 'redacao', passwordHash: hash, role: 'editor', headline: 'Equipa editorial', bio: 'Conta institucional da reda\u00e7\u00e3o do O OLHO. N\u00e3o permite in\u00edcio de sess\u00e3o.', avatarColor: '#0e7cff', status: 'suspenso' });
    }
    const email = String(config.get('ADMIN_EMAIL', 'suporte@olho.ao')).toLowerCase();
    if (!db.users.byUnique('email', email)) {
      const password = String(config.get('ADMIN_SENHA', '1315olho'));
      db.users.insert({ publicId: ids.next('users', 'publicId', 6), email, name: 'Suporte O OLHO', username: 'suporte', passwordHash: await hasher.hash(password), role: 'admin', headline: 'Administra\u00e7\u00e3o', mustChangePassword: false, avatarColor: '#4f6bed' });
    }
  }

  content() {
    const { db, config } = this.s;
    if (config.serverless) return;
    const marker = path.join(config.dataDir, '.limpeza-demo');
    if (fs.existsSync(marker)) return;
    const author = db.users.byUnique('username', 'redacao');
    if (author) {
      for (const row of db.articles.find({ authorId: author.id })) {
        for (const rev of db.revisions.find({ articleId: row.id })) db.revisions.remove(rev.id);
        db.articles.remove(row.id);
      }
    }
    fs.writeFileSync(marker, new Date().toISOString());
  }
}

module.exports = Seeder;
