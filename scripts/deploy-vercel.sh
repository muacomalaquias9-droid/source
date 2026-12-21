#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."

command -v node >/dev/null || { echo "Instale o Node.js 22"; exit 1; }
command -v git >/dev/null || { echo "Instale o Git"; exit 1; }
command -v openssl >/dev/null || { echo "Instale o openssl"; exit 1; }
command -v vercel >/dev/null || npm i -g vercel

node --test tests/*.test.js

if [ ! -d .git ]; then git init -b main; fi
git add .
git diff --cached --quiet || git commit -m "${1:-atualizacao}"
if git remote get-url origin >/dev/null 2>&1; then git push -u origin main || true; fi

vercel whoami >/dev/null 2>&1 || vercel login
[ -d .vercel ] || vercel link --yes

have() { vercel env ls production 2>/dev/null | grep -q "^ *$1 "; }
setenv() { printf '%s' "$2" | vercel env add "$1" production >/dev/null && echo "definida: $1"; }

have OLHO_CHAVE || setenv OLHO_CHAVE "$(openssl rand -hex 32)"
have CRON_SECRET || setenv CRON_SECRET "$(openssl rand -hex 24)"
have COOKIE_SECURE || setenv COOKIE_SECURE "1"

if ! have ADMIN_EMAIL; then
  read -r -p "Email do administrador: " AE
  setenv ADMIN_EMAIL "$AE"
fi
if ! have ADMIN_SENHA; then
  read -r -s -p "Palavra-passe do administrador (minimo 12 caracteres recomendado): " AS; echo
  setenv ADMIN_SENHA "$AS"
fi

if ! have KV_REST_API_URL && ! have UPSTASH_REDIS_REST_URL; then
  echo
  echo "Falta a base de dados. No painel da Vercel: projeto > Storage > Create Database > Upstash for Redis > Connect Project."
  read -r -p "Depois de ligar, prima Enter para continuar..." _
fi

URL=$(vercel --prod --yes | tail -n 1)
have SITE_URL || { setenv SITE_URL "$URL"; URL=$(vercel --prod --yes | tail -n 1); }

echo
echo "Publicado em: $URL"
curl -s -o /dev/null -w "Estado da pagina inicial: %{http_code}\n" "$URL/"
