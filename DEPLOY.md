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

- Entre em `/admin` com `suporte@olho.ao` e mude a palavra-passe.
- Faca copias: `node scripts/backup.js` (guarde tambem a `OLHO_CHAVE`; sem ela os dados nao abrem).
