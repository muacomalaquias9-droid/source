'use strict';

class BackupJob {
  constructor(s) { this.s = s; this.type = 'backup.run'; }

  async run() {
    const r = await this.s.backups.run('automatico');
    if (r.status !== 'ok') throw new Error(r.error || 'backup falhou');
    return { id: r.id, files: r.files || r.records };
  }
}

class HousekeepingJob {
  constructor(s) { this.s = s; this.type = 'housekeeping'; }

  async run() {
    return { sessions: this.s.sessions.cleanup(), events: this.s.analytics.prune(), jobs: this.s.queue.prune() };
  }
}

module.exports = { BackupJob, HousekeepingJob };
