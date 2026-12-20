'use strict';
const path = require('node:path');
const Bootstrap = require('../server/Bootstrap');

(async () => {
  const boot = new Bootstrap(path.resolve(__dirname, '..'));
  await boot.build();
  const entry = boot.s.backups.run('terminal');
  boot.s.db.flush();
  console.log(JSON.stringify({ copia: entry.id, estado: entry.status, ficheiros: entry.files, bytes: entry.bytes, verificada: entry.verified, erro: entry.error }, null, 2));
  process.exit(entry.status === 'ok' ? 0 : 1);
})().catch((e) => { console.error(e.message); process.exit(1); });
