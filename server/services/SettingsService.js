'use strict';

class SettingsService {
  static defaults = [
    ['site.nome', 'O OLHO', 'geral', 'Nome do portal', false],
    ['site.slogan', 'Descodificar o presente, antecipar o futuro.', 'geral', 'Slogan', false],
    ['site.descricao', 'Portal de noticias especializado em ciberseguranca, inteligencia artificial, direito digital, tecnologia, mineracao, energia e geopolitica, com foco em Angola, Africa e o mundo.', 'geral', 'Descricao SEO', false],
    ['idiomas', [{ code: 'pt', name: 'Portugu\u00eas', rtl: false }, { code: 'en', name: 'English', rtl: false }, { code: 'es', name: 'Espa\u00f1ol', rtl: false }, { code: 'fr', name: 'Fran\u00e7ais', rtl: false }, { code: 'de', name: 'Deutsch', rtl: false }, { code: 'zh', name: '\u4e2d\u6587', rtl: false }, { code: 'ar', name: '\u0627\u0644\u0639\u0631\u0628\u064a\u0629', rtl: true }], 'idiomas', 'Idiomas disponiveis', false],
    ['registo.aberto', true, 'geral', 'Permitir registo publico de leitores', false],
    ['comentarios.moderacao', false, 'geral', 'Moderar comentarios antes de aparecerem', false],
    ['ia.pesquisaWeb', true, 'ia', 'O assistente pesquisa na web (Google/Wikipedia) quando nao sabe', false],
    ['ia.ativa', true, 'ia', 'Monitorizacao automatica ativa', false],
    ['ia.modelo', 'olho-ia-local', 'ia', 'Motor de analise', false],
    ['ia.limiarDuplicado', 0.68, 'ia', 'Limiar de similaridade para duplicados (0-1)', false],
    ['ia.janelaTendenciasHoras', 48, 'ia', 'Janela de tendencias (horas)', false],
    ['ia.rascunhosAutomaticos', true, 'ia', 'Preparar rascunhos automaticamente para topicos relevantes', false],
    ['ia.maxRascunhosPorCiclo', 5, 'ia', 'Maximo de rascunhos por ciclo', false],
    ['ia.prompt.estilo', 'Tom sobrio, factual e claro. Atribuir sempre a fonte. Separar factos confirmados de alegacoes.', 'ia', 'Diretrizes de estilo dos rascunhos', false],
    ['ia.prompt.chat', 'Responder apenas com base no conteudo do portal e na base de conhecimento. Indicar quando nao existe informacao.', 'ia', 'Diretrizes do assistente', false],
    ['smtp.host', '', 'email', 'Servidor SMTP', false],
    ['smtp.porta', 587, 'email', 'Porta SMTP', false],
    ['smtp.seguro', false, 'email', 'TLS implicito (porta 465)', false],
    ['smtp.utilizador', '', 'email', 'Utilizador SMTP', false],
    ['smtp.senha', '', 'email', 'Senha SMTP', true],
    ['smtp.remetente', '', 'email', 'Remetente (ex: O OLHO <newsletter@dominio.ao>)', false],
    ['newsletter.intervaloDias', 15, 'newsletter', 'Intervalo entre edicoes (dias)', false],
    ['newsletter.ultimaGeracao', '', 'newsletter', 'Ultima geracao', false],
    ['newsletter.lote', 20, 'newsletter', 'Emails por lote de envio', false],
    ['backup.ativo', true, 'backup', 'Backups automaticos', false],
    ['backup.retencaoDias', 14, 'backup', 'Retencao dos backups (dias)', false],
    ['backup.horaUTC', 3, 'backup', 'Hora do backup (UTC)', false],
    ['analytics.retencaoDias', 400, 'analytics', 'Retencao de eventos (dias)', false],
    ['seo.twitter', '', 'geral', 'Conta X/Twitter (sem @)', false]
  ];

  constructor(db, vault) {
    this.db = db;
    this.vault = vault;
    this.cache = new Map();
    this.listeners = new Set();
    this.seedDefaults();
    this.reload();
  }

  seedDefaults() {
    for (const [key, value, group, label, secret] of SettingsService.defaults) {
      if (!this.db.settings.byUnique('key', key)) this.db.settings.insert({ key, value: { v: value }, group, label, secret });
    }
  }

  reload() {
    this.cache.clear();
    for (const row of this.db.settings.snapshot()) this.cache.set(row.key, row.secret && row.value.v ? this.vault.decryptText(row.value.v) : row.value.v);
  }

  get(key, fallback) {
    return this.cache.has(key) ? this.cache.get(key) : fallback;
  }

  set(key, value) {
    const row = this.db.settings.byUnique('key', key);
    if (!row) return false;
    const stored = row.secret && value ? this.vault.encryptText(value) : value;
    this.db.settings.update(row.id, { value: { v: stored } });
    this.cache.set(key, value);
    for (const fn of this.listeners) fn(key, value);
    return true;
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  grouped(includeSecrets) {
    const out = {};
    for (const row of this.db.settings.find({}, { sort: 'group,key' })) {
      const value = this.cache.get(row.key);
      (out[row.group] = out[row.group] || []).push({ key: row.key, label: row.label, secret: row.secret, value: row.secret && !includeSecrets ? (value ? '********' : '') : value, type: typeof value === 'boolean' ? 'boolean' : typeof value === 'number' ? 'number' : Array.isArray(value) || (value && typeof value === 'object') ? 'json' : 'text' });
    }
    return out;
  }

  publicInfo() {
    return { nome: this.get('site.nome'), slogan: this.get('site.slogan'), descricao: this.get('site.descricao'), registoAberto: this.get('registo.aberto') };
  }
}

module.exports = SettingsService;
