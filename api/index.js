'use strict';
const path = require('node:path');
const Bootstrap = require('../server/Bootstrap');

let booting = null;

function boot() {
  if (!booting) {
    booting = (async () => {
      const boot = new Bootstrap(path.resolve(__dirname, '..'));
      await boot.build();
      const s = boot.s;
      const app = boot.assemble();
      await s.db.commit(true);
      return { s, app };
    })();
    booting.catch(() => { booting = null; });
  }
  return booting;
}

function fail(res, err) {
  if (res.headersSent) { res.end(); return; }
  res.statusCode = 500;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  console.error('arranque', err && err.message ? err.message : err);
  res.end(JSON.stringify({ ok: false, erro: { codigo: 'indisponivel', mensagem: 'Servico indisponivel. Consulte os registos do servidor.' } }));
}

module.exports = async (req, res) => {
  try {
    const { s, app } = await boot();
    const url = String(req.url || '');
    await s.db.sync(url.startsWith('/api/admin/analytics'));
    const end = res.end.bind(res);
    let finished = false;
    res.end = (...args) => {
      if (finished) return res;
      finished = true;
      s.db.commit().then(() => end(...args), (err) => { s.logger.error('db', err.message); end(...args); });
      return res;
    };
    await app.handle(req, res);
  } catch (err) {
    fail(res, err);
  }
};
