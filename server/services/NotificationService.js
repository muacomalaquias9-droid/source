'use strict';

class NotificationService {
  constructor(db, hub, bus) {
    this.db = db;
    this.hub = hub;
    bus.on('artigo:publicado', (a) => this.hub.publish('ultima_hora', { titulo: a.title, url: '/pagina=?' + a.publicId, categoria: a.categoryName || '' }, { type: 'publico' }));
    bus.on('ia:rascunho', (d) => this.notifyStaff('rascunho', 'Novo rascunho do O OLHO IA', d.title, '/cordenacao/ai?aba=rascunhos'));
    bus.on('fonte:falha', (s) => this.notifyStaff('fonte', 'Falha na fonte ' + s.name, s.error, '/cordenacao/sources'));
    bus.on('job:falha', (j) => this.notifyStaff('job', 'Tarefa falhou: ' + j.type, j.error, '/cordenacao/ai?aba=tarefas'));
    bus.on('artigo:revisao', (a) => this.notifyStaff('revisao', 'Artigo para revisao', a.title, '/cordenacao/newsroom'));
    bus.on('newsletter:aprovacao', (n) => this.notifyStaff('newsletter', 'Newsletter para aprovacao', n.title, '/cordenacao/newsletter'));
  }

  notifyStaff(kind, title, body, link) {
    const n = this.db.notifications.insert({ audience: 'equipa', kind, title: String(title).slice(0, 160), body: String(body || '').slice(0, 400), link: link || '' });
    this.hub.publish('notificacao', this.view(n), { type: 'equipa' });
    return n;
  }

  notifyUser(userId, kind, title, body, link) {
    const n = this.db.notifications.insert({ audience: 'utilizador', userId, kind, title: String(title).slice(0, 160), body: String(body || '').slice(0, 400), link: link || '' });
    this.hub.publish('notificacao', this.view(n), { type: 'utilizador', userId });
    return n;
  }

  view(n, userId) {
    return { id: n.id, kind: n.kind, title: n.title, body: n.body, link: n.link, createdAt: n.createdAt, read: userId ? n.readBy.includes(userId) : false };
  }

  listFor(user, limit) {
    const staff = user.role !== 'leitor';
    const rows = this.db.notifications.find((n) => (n.audience === 'utilizador' && n.userId === user.id) || (staff && n.audience === 'equipa'), { sort: '-createdAt', limit: limit || 30 });
    return rows.map((n) => this.view(n, user.id));
  }

  unread(user) {
    return this.listFor(user, 60).filter((n) => !n.read).length;
  }

  markAllRead(user) {
    for (const n of this.listFor(user, 60)) {
      if (n.read) continue;
      const row = this.db.notifications.peek(n.id);
      if (row) this.db.notifications.update(row.id, { readBy: [...row.readBy, user.id].slice(-200) });
    }
  }
}

module.exports = NotificationService;
