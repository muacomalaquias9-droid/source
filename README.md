# O OLHO

Portal editorial com inteligencia propria, base de dados propria e zero dependencias externas. Node.js 20+ (testado em 22). Nao ha `npm install`.

## Arrancar

    node server/index.js        # ou ./iniciar.sh  /  iniciar.bat

O acesso de administracao vem apenas das variaveis de ambiente `ADMIN_EMAIL` e `ADMIN_SENHA` (nao ha palavra-passe na base de dados). Painel: `/cordenacao` (a rota antiga /admin nao existe; a pagina de entrada nao tem ligacao em nenhum sitio publico). O dono entra com as variaveis de ambiente; outros colaboradores (moderador ou administrador) sao criados em Equipa, com email e palavra-passe cifrada.

A pagina `/` e o portal de noticias. Nao ha artigos de demonstracao: so a administracao publica. Para ficar online veja `DEPLOY.md`.

Recuperar acesso: `node scripts/reset-admin.js`. Copia manual: `node scripts/backup.js`. Testes: `npm test`.

## Variaveis de ambiente (ver `.env.example`)

| Variavel | Funcao |
|---|---|
| PORT, HOST | Endereco do servidor |
| SITE_URL | URL publico (sitemap, RSS, OG, links de newsletter) |
| DATA_DIR | Pasta da base de dados, uploads, backups e logs |
| COOKIE_SECURE | `1` atras de HTTPS |
| CONFIAR_PROXY | `1` se estiver atras de proxy (Nginx/Caddy) |
| OLHO_CHAVE | Chave mestra (cifra da base). Se vazia, e gerada em `data/.chave` |
| ADMIN_EMAIL | E-mail do administrador (obrigatorio) |
| ADMIN_SENHA | Palavra-passe do administrador (obrigatoria) |
| CONTACT_EMAIL | E-mail de contacto nas paginas legais |

**Guarde a chave mestra e os backups**: sem ela a base de dados cifrada nao pode ser lida.

SMTP (newsletter) configura-se em `/cordenacao/definicoes`. Sem SMTP, as mensagens ficam em fila com estado `sem_smtp` e nunca sao dadas como enviadas.

## Arquitetura

- `server/core` HTTP, router, templates, SSE em tempo real
- `server/db` base de dados propria (colecoes cifradas AES-256-GCM, comprimidas, escrita atomica)
- `server/security` scrypt, sessoes, CSRF, rate limit, SSRF, auditoria, permissoes
- `server/ai` motor proprio (BM25, embeddings por hashing, Naive Bayes, extracao de entidades, duplicados, resumo, chat por recuperacao)
- `server/queue` fila persistente, worker e agendador
- `server/services`, `server/controllers`, `server/views`, `public/`

URLs: artigo `/pagina=?ID`, seccao `/secao=?slug`, perfil `/perfil=?ID`.

## Limites honestos

- O "O OLHO IA" e um motor de PLN local, nao um modelo de linguagem generativo: responde apenas com base nos artigos publicados e na base de conhecimento, e admite quando nao sabe.
- Interface em 7 idiomas (pt, en, es, fr, de, zh, ar) e extensivel no painel; artigos so aparecem traduzidos se a traducao for fornecida.
- As ilustracoes sao SVG procedurais; fotografias reais carregam-se em `/cordenacao/media`.
- As fontes RSS iniciais vem **inativas** e os URLs devem ser testados no painel antes de ativar.
- Nada e publicado sem aprovacao humana. Metricas de visitantes sao estimativas anonimas (sem cookies).
- Uma copia de seguranca so vale depois de verificada (o painel mostra o estado).


## Chat de IA (/ia)

- Ecra inteiro, otimizado para telemovel, com historico de conversas (contas guardam em todos os dispositivos), anexos (TXT, MD, CSV, JSON, DOCX, PDF com texto; imagens ficam guardadas mas a IA nao as interpreta), calculadora, conversao de unidades, hora de Luanda e conversa geral.
- Sem limite de tokens: o motor e local. Criado por Isaac Muaco.
- Pesquisa web: usa a API oficial do Google se definir `GOOGLE_API_KEY` e `GOOGLE_CX` no `.env` (Programmable Search Engine); sem chaves tenta a pagina do Google e, se for bloqueada, o DuckDuckGo. A Wikipedia e consultada em paralelo. O servidor precisa de acesso a internet.
- A IA aprende: respostas da web marcadas com "gostei" passam a fazer parte da base de conhecimento.
