'use strict';

class RealtimeHub {
  constructor() {
    this.clients = new Set();
    this.beat = setInterval(() => this.write(null, ': ping\n\n'), 25000);
    this.beat.unref();
  }

  attach(ctx, meta) {
    const res = ctx.res;
    ctx.sent = true;
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 4000\n\n');
    const client = { res, userId: meta.userId || '', staff: !!meta.staff, id: Math.random().toString(36).slice(2) };
    this.clients.add(client);
    ctx.req.on('close', () => this.clients.delete(client));
    this.send(client, 'ligado', { clientes: this.clients.size });
    return client;
  }

  write(client, chunk) {
    const targets = client ? [client] : [...this.clients];
    for (const c of targets) { try { c.res.write(chunk); } catch (e) { this.clients.delete(c); } }
  }

  send(client, event, data) {
    this.write(client, 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
  }

  publish(event, data, audience) {
    for (const c of this.clients) {
      const target = audience || { type: 'publico' };
      if (target.type === 'equipa' && !c.staff) continue;
      if (target.type === 'utilizador' && c.userId !== target.userId) continue;
      this.send(c, event, data);
    }
  }

  count() {
    return this.clients.size;
  }
}

module.exports = RealtimeHub;
