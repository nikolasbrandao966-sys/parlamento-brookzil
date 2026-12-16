# Parlamento Brookzil — RP Político — Brookhaven

Simulação legislativa para roleplay: Câmara dos Deputados, Senado Federal e Assembleia Legislativa, com partidos, proposições, emendas, votações, eleições da Mesa Diretora e painel administrativo.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- SQLite local via `node:sqlite` (banco em `data/parlamento.db`, criado automaticamente) ou Neon (Postgres) em produção (`DATABASE_URL`)
- CSS próprio em `app/globals.css`

## Rodar localmente

Requer Node.js 22.5 ou superior.

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`. O banco local é criado e populado com apenas a conta administradora Nikolas na primeira execução.

Para produção local:

```bash
npm run build
npm run start
```

## Conta inicial

O seed cria apenas a conta administradora:

- E-mail: `admin@brookzil.gov`
- Senha: `Admin@2026`

Partidos, parlamentares e demais dados são criados pelo administrador.

## Estrutura

- `app/` — páginas e Server Actions
- `components/` — componentes de interface
- `lib/` — banco, autenticação, consultas e dados iniciais
- `data/` — banco SQLite local (ignorado pelo Git)

## Variáveis de ambiente

- `DATABASE_PATH` — caminho opcional do arquivo SQLite local
- `DATABASE_URL` — connection string do Neon (Postgres) usada em produção
- `ALLOWED_DEV_ORIGINS` / `ALLOWED_ACTION_ORIGINS` — origens extras de preview, separadas por vírgula
