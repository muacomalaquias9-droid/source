'use strict';
const path = require('node:path');
const Config = require('./core/Config');
const Logger = require('./core/Logger');
const EventBus = require('./core/EventBus');
const RealtimeHub = require('./core/RealtimeHub');
const TemplateEngine = require('./core/TemplateEngine');
const Application = require('./core/Application');
const Vault = require('./security/Vault');
const PasswordHasher = require('./security/PasswordHasher');
const RateLimiter = require('./security/RateLimiter');
const SecurityHeaders = require('./security/SecurityHeaders');
const Authorizer = require('./security/Authorizer');
const SsrfGuard = require('./security/SsrfGuard');
const AuditLog = require('./security/AuditLog');
const SessionManager = require('./security/SessionManager');
const Database = require('./db/Database');
const models = require('./models');
const OlhoIA = require('./ai/OlhoIA');
const ChatEngine = require('./ai/ChatEngine');
const Seeder = require('./seed/Seeder');
const JobQueue = require('./queue/JobQueue');
const Worker = require('./queue/Worker');
const Scheduler = require('./queue/Scheduler');

class Bootstrap {
  constructor(root) {
    this.root = root;
    this.s = {};
  }

  async build() {
    const s = this.s;
    s.config = new Config(this.root);
    s.kv = require('./db/KvClient').fromConfig(s.config);
    if (s.config.serverless && !s.kv) throw new Error('Base de dados remota em falta: ligue o Upstash Redis (Vercel KV) e defina KV_REST_API_URL e KV_REST_API_TOKEN (ou UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN) e volte a publicar. Variaveis encontradas: ' + Object.keys(s.config.values || {}).filter((k) => /KV|REDIS|UPSTASH/i.test(k)).join(', '));
    s.logger = new Logger(s.config.dataDir, s.config.get('LOG_NIVEL', 'info'), s.config.serverless);
    s.vault = new Vault(s.config.masterKey());
    s.bus = new EventBus();
    s.hub = new RealtimeHub();
    s.db = new Database(s.config, s.vault, s.logger, s.kv);
    await s.db.preload(models);
    s.db.register(models);
    s.limiter = new RateLimiter();
    s.hasher = new PasswordHasher();
    s.authz = new Authorizer();
    s.ssrf = new SsrfGuard();
    s.audit = new AuditLog(s.db, s.vault);
    s.sessions = new SessionManager(s.db, s.vault, s.config);
    s.settings = new (require('./services/SettingsService'))(s.db, s.vault);
    s.translations = new (require('./services/TranslationService'))(s.db, s.settings);
    s.ids = new (require('./services/PublicIdService'))(s.db);
    s.illustrations = new (require('./services/IllustrationFactory'))();
    s.notifications = new (require('./services/NotificationService'))(s.db, s.hub, s.bus);
    s.categories = new (require('./services/CategoryService'))(s.db, s.audit);
    s.ia = new OlhoIA({ db: s.db, settings: s.settings, bus: s.bus, logger: s.logger, config: s.config });
    s.chat = new ChatEngine(s.ia, s.db, s.settings);
    s.assistant = new (require('./ai/assistant/AssistantEngine'))(s.chat, s.ia, s.settings, s.config, s.logger);
    s.documents = new (require('./ai/assistant/DocumentReader'))();
    s.queue = new JobQueue(s.db, s.logger, s.bus);
    const AuthService = require('./services/AuthService');
    s.auth = new AuthService(s);
    s.users = new (require('./services/UserService'))(s);
    s.apiKeys = new (require('./services/ApiKeyService'))(s);
    s.articles = new (require('./services/ArticleService'))(s);
    s.comments = new (require('./services/CommentService'))(s);
    s.social = new (require('./services/SocialService'))(s);
    s.seo = new (require('./services/SeoService'))(s.config, s.settings, s.db, s.articles, s.categories);
    s.analytics = new (require('./services/AnalyticsService'))(s.db, s.vault, s.settings);
    s.media = new (require('./services/MediaService'))(s);
    s.backups = new (require('./services/BackupService'))(s.config, s.db, s.settings, s.bus, s.logger);
    s.parser = new (require('./services/FeedParser'))();
    s.fetcher = new (require('./services/FeedFetcher'))(s.ssrf, s.config);
    s.sources = new (require('./services/SourceService'))(s);
    s.mail = new (require('./services/MailService'))(s.db, s.settings, s.vault, s.logger, s.config);
    s.newsletters = new (require('./services/NewsletterService'))(s);
    s.pages = new (require('./services/PageBuilder'))(s);
    s.views = new TemplateEngine(s.config.viewsDir, path.join(s.config.publicDir, 'icones'), s.translations);
    await new Seeder(s).run();
    s.ia.rebuildIndex();
    return this;
  }

  jobHandlers() {
    const s = this.s;
    const nl = require('./queue/jobs/NewsletterJob');
    const mt = require('./queue/jobs/MaintenanceJobs');
    return [
      new (require('./queue/jobs/SourceSyncJob'))(s), new (require('./queue/jobs/ItemAnalyzeJob'))(s), new (require('./queue/jobs/DraftGenerateJob'))(s),
      new (require('./queue/jobs/TrendsRefreshJob'))(s), new (require('./queue/jobs/PublishDueJob'))(s), new nl.NewsletterPrepareJob(s), new nl.NewsletterDispatchJob(s),
      new nl.NewsletterSendJob(s), new nl.EmailSendJob(s), new nl.EmailFlushJob(s), new mt.BackupJob(s), new mt.HousekeepingJob(s)
    ];
  }

  assemble() {
    const s = this.s;
    s.worker = new Worker(s.queue, this.jobHandlers(), s.logger, 2);
    s.scheduler = new Scheduler(s);
    s.app = new Application({ db: s.db, config: s.config, logger: s.logger, limiter: s.limiter, sessions: s.sessions, headers: new SecurityHeaders(s.config), views: s.views, i18n: s.translations });
    s.app.pageData = (ctx, meta) => s.pages.build(ctx, meta);
    const controllers = ['Public', 'Auth', 'Content', 'Chat', 'Realtime', 'Seo', 'Admin', 'Newsroom', 'AiAdmin', 'Source', 'NewsletterAdmin', 'MediaAdmin', 'AnalyticsAdmin', 'Api', 'Cron', 'Reader'];
    s.app.mount(controllers.map((name) => new (require('./controllers/' + name + 'Controller'))(s)));
    return s.app;
  }

  async start() {
    const s = this.s;
    this.assemble();
    s.worker.start();
    s.scheduler.start();
    const info = await s.app.listen();
    s.logger.info('servidor', 'O OLHO em http://localhost:' + info.port);
    return info;
  }

  async stop() {
    const s = this.s;
    s.scheduler.stop();
    s.worker.stop();
    await s.app.close();
    s.db.close();
  }
}

module.exports = Bootstrap;
