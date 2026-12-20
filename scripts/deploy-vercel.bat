@echo off
cd /d "%~dp0\.."
where vercel >nul 2>&1 || call npm i -g vercel
where git >nul 2>&1 || (echo Instale o Git & exit /b 1)
if not exist .git git init -b main
git add .
git commit -m "atualizacao"
git remote get-url origin >nul 2>&1 && git push -u origin main
vercel whoami >nul 2>&1 || vercel login
if not exist .vercel vercel link --yes
vercel --prod --yes
