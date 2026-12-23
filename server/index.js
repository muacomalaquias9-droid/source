'use strict';
const path = require('node:path');
const Bootstrap = require('./Bootstrap');

async function main() {
  const boot = new Bootstrap(path.resolve(__dirname, '..'));
  await boot.build();
  const info = await boot.start();
  console.log('\n  O OLHO pronto: http://localhost:' + info.port + '\n  Administracao: http://localhost:' + info.port + '/cordenacao\n');
  const shutdown = async () => { await boot.stop(); process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  process.on('unhandledRejection', (e) => boot.s.logger.error('processo', 'rejeicao nao tratada: ' + (e && e.message ? e.message : e)));
}

main().catch((err) => { console.error('Falha ao iniciar:', err); process.exit(1); });
