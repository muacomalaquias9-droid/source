'use strict';
const path = require('node:path');
const Bootstrap = require('../server/Bootstrap');

(async () => {
  const boot = new Bootstrap(path.resolve(__dirname, '..'));
  await boot.build();
  const { db, hasher, vault, sessions } = boot.s;
  const admin = db.users.byUnique('username', 'admin');
  if (!admin) { console.error('Conta admin nao encontrada.'); process.exit(1); }
  const password = vault.token(12).replace(/[-_]/g, 'x') + 'A9!k';
  db.users.update(admin.id, { passwordHash: await hasher.hash(password), mustChangePassword: true, failedLogins: 0, lockedUntil: '', status: 'ativo' });
  sessions.destroyAllFor(admin.id);
  db.flush();
  console.log('Nova palavra-passe do administrador (mostrada apenas agora):\n' + password);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
