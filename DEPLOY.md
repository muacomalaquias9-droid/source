# Colocar O OLHO online

O servidor Node e a base de dados cifrada correm juntos no servidor. O navegador nunca acede a base de dados: so fala com a API (`/api`).

## VPS (Ubuntu) com HTTPS

1. Instale Node 22 e copie a pasta do projeto para `/opt/o-olho`.
2. Gere uma chave: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` e guarde-a em local seguro.
3. Crie `/opt/o-olho/.env` (veja `.env.example`) com:
   `SITE_URL=https://o-seu-dominio.ao`, `COOKIE_SECURE=1`, `CONFIAR_PROXY=1`, `OLHO_CHAVE=<a chave>`, `HOST=127.0.0.1`, `PORT=3000`.
4. Servico systemd: `ExecStart=/usr/bin/node server/index.js`, `WorkingDirectory=/opt/o-olho`, `Restart=always`.
5. Caddy (HTTPS automatico), ficheiro `Caddyfile`:

```
o-seu-dominio.ao {
  reverse_proxy 127.0.0.1:3000
}
```

## Docker

```
export OLHO_CHAVE=$(node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))")
docker compose up -d --build
```

Os dados ficam no volume `olho-dados`. Coloque um proxy HTTPS (Caddy ou nginx) a frente da porta 3000.

## PaaS (Render, Railway, Fly.io)

Use o `Dockerfile`, monte um disco persistente em `/dados` e defina as variaveis acima. Sem disco persistente a base de dados perde-se a cada deploy.

## Depois de publicar

- Entre em `/cordenacao` com o e-mail e a senha que definiu em ADMIN_EMAIL e ADMIN_SENHA.
- Faca copias: `node scripts/backup.js` (guarde tambem a `OLHO_CHAVE`; sem ela os dados nao abrem).

## Vercel

O OLHO corre na Vercel como uma unica funcao (`api/index.js`) com as rotas redireccionadas por `vercel.json`. Os ficheiros `.olho` nao persistem na Vercel, por isso a base de dados propria (mesmas colecoes, mesmo cofre AES-256-GCM) grava em Upstash Redis atraves da API REST, com controlo optimista de concorrencia.

1. Em Storage / Marketplace, crie uma base Upstash Redis e ligue-a ao projeto. Isto define `KV_REST_API_URL` e `KV_REST_API_TOKEN` (ou `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`).
2. Defina `ADMIN_EMAIL` e `ADMIN_SENHA` (obrigatorias; as credenciais do administrador vivem apenas na Vercel, nunca na base de dados) e `OLHO_CHAVE` (64 hex, `openssl rand -hex 32`), `SITE_URL`, `COOKIE_SECURE=1` e `CRON_SECRET` (texto longo aleatorio).
3. Opcionais: `CONTACT_EMAIL` (e-mail mostrado nas paginas legais), `GOOGLE_API_KEY`, `GOOGLE_CX`, SMTP_*, `UPLOAD_MAX_MB` (maximo efectivo 4), `DB_LAZY_MS`.
4. Faca deploy. O cron diario chama `/api/cron/tick` com `Authorization: Bearer $CRON_SECRET`; em planos Pro pode aumentar a frequencia em `vercel.json`, ou usar um servico externo a chamar esse URL.

Limites em ambiente serverless: sem tempo real (SSE desligado), limitador de pedidos por instancia, uploads ate 4 MB, copias de seguranca proprias (ver abaixo), eventos de analitica gravados em lote (podem perder-se se a instancia for congelada).

Deploy automatico: `npm run deploy` (ou `bash scripts/deploy-vercel.sh "mensagem"`). No Windows: `scripts\deploy-vercel.bat`. O script testa, faz commit e push, liga o projeto, cria as variaveis em falta, publica e verifica a pagina inicial.

Copias de seguranca (Vercel): em `/cordenacao/backups` o administrador cria copias cifradas e verificadas, descarrega o ficheiro `.bak`, importa, restaura (escrevendo RESTAURAR; antes e criada uma copia automatica) e apaga. Ha uma copia diaria automatica no login do admin e no cron; guardam-se as ultimas 10. Guarde tambem `OLHO_CHAVE`: sem ela as copias nao abrem.

Portal: so o administrador publica (artigos e videos por ligacao YouTube, Vimeo ou .mp4/.webm). Nao existem contas de leitores. O CSS e proprio (sem Tailwind, por causa da politica CSP estrita e de nao haver dependencias).

Editor e equipa: o editor de noticias tem blocos (titulos, citacoes, listas, caixas, imagens), ate 5 imagens por noticia, estilo de jornal (classico, moderno, revista, tabloide), moldura das imagens e pre-visualizacao (feed, artigo, telemovel). Em `/cordenacao/equipa` o administrador cria acessos para moderadores e administradores. Tres tentativas de entrada falhadas bloqueiam o dispositivo durante 1 minuto (bloqueio local, mantido ao atualizar a pagina); o servidor aplica ainda limites por IP e bloqueio de conta.
Modelo de IA: OLHO 1.0, motor proprio no servidor (sem APIs de IA de terceiros), com base de conhecimento interna e pesquisa em fontes publicas da web.

API propria do OLHO 1.0: em `/cordenacao/api` o administrador cria chaves (`olho_...`, guardadas apenas como hash) e qualquer aplicacao pode chamar `POST /api/v1/chat` com `Authorization: Bearer <chave>` e `{"message":"..."}`. `GET /api/v1/modelo` descreve o modelo. Limite: 60 pedidos por minuto por chave. Em IA > Conhecimento o administrador treina o modelo (entrada a entrada ou em massa, `pergunta | resposta`); as perguntas sem resposta aparecem em "Sem resposta" para serem ensinadas.

## Versao com leitores, reaccoes e comentarios

1. Vercel: o projecto precisa de um Upstash Redis ligado (KV_REST_API_URL e KV_REST_API_TOKEN) e de OLHO_CHAVE, ADMIN_EMAIL, ADMIN_SENHA e SITE_URL. Sem isto o site nao arranca.
2. Publicar: `vercel --prod`. O vercel.json usa `estatico` como pasta publica vazia, para que todos os pedidos passem pelo servidor.
3. Depois de publicar, abrir o painel e confirmar a mensagem "Base de dados ligada e a gravar".
4. Confirmar que /package.json, /vercel.json, /.env e /index.html devolvem 404.
5. Localmente a base de dados fica em `data/db`, com copia em `data/db/copia` actualizada a cada gravacao.

Leitores: /entrar (criar conta) e /conta. Coordenacao: /cordenacao.
