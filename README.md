# Haion

Plataforma de produção de conteúdo (Duo e Editorial) do Rubens. Esta versão cobre a **Etapa 1** da especificação da v1: base, acesso ao painel, clientes, produtos, canais, cadência, ciclos semanais, vagas, calendário, auditoria e alertas. Detalhes em [`docs/etapa-1.md`](docs/etapa-1.md). A **Etapa 2** está em andamento: a parte 2a (pauta manual, banco e reserva de temas, material do cliente) está em [`docs/etapa-2.md`](docs/etapa-2.md).

## Estrutura

| Pasta | O que tem |
| --- | --- |
| `apps/painel` | Painel em Next.js 15, servido na Cloudflare pelo OpenNext (Worker `haion-painel`) |
| `packages/db` | Migrações do Supabase, tipos gerados, rótulos em português e teste SQL do fluxo |
| `packages/agenda` | Regras de cadência (prazos, vagas, reconciliação), com testes |
| `jobs` | Tarefas agendadas no Trigger.dev (vagas pela cadência, varredura de prazos) |
| `midia`, `docs` | Mídia (etapas seguintes) e documentação |

## Rodar localmente

Requer Node 22 e pnpm 10.

```bash
pnpm install
cp apps/painel/.dev.vars.example apps/painel/.env.local   # preencha SUPABASE_SECRET_KEY
pnpm dev                                                    # http://localhost:3000
pnpm test                                                   # testes da agenda
pnpm typecheck
```

Para ver como roda na Cloudflare: `cp apps/painel/.dev.vars.example apps/painel/.dev.vars`, preencha e rode `pnpm --filter @haion/painel preview`.

## Acesso ao painel (aberto, por enquanto)

Decisão do Rubens: por enquanto o painel é só dele e abre direto no endereço do Worker, sem login, senha ou código. **Quem tiver o endereço abre o painel.**

- O painel fala com o banco pelo servidor, com a chave secreta do Supabase, que nunca vai ao navegador. A auditoria registra as ações do painel como do Rubens e as dos jobs como do sistema.
- O painel não aparece em buscadores (`X-Robots-Tag: noindex`) e não manda o endereço para outros sites (`Referrer-Policy: no-referrer`).
- **Antes de compartilhar a plataforma**, a trava volta: todas as páginas e ações passam por `exigirDono` (`apps/painel/src/lib/acesso.ts`) e pelo `middleware.ts`. O login do Supabase (`app_owners`, RLS) continua pronto no banco. Uma trava por link secreto já existiu (PR #2) e pode ser recuperada do histórico.

## Variáveis (nunca no código, no git ou no chat)

| Onde | Variável | Para quê |
| --- | --- | --- |
| Worker `haion-painel` (Cloudflare) | `SUPABASE_URL` | já vai no `wrangler.jsonc` |
| Worker `haion-painel` (Cloudflare), como **Secret** | `SUPABASE_SECRET_KEY` | o painel lê e grava no banco pelo servidor |
| Deploy na Cloudflare | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | só se o deploy for pela linha de comando; com Workers Builds ligado ao repositório, não precisa |
| Trigger.dev (dev e prod) | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | os jobs escrevem como sistema |
| Máquina que faz deploy dos jobs | `TRIGGER_PROJECT_REF`, `TRIGGER_SECRET_KEY` | `npx trigger.dev deploy` dentro de `jobs/` |

As chaves secretas **nunca** vão para o navegador.

## Banco (Supabase)

Projeto de desenvolvimento: `haion` (`zgfkhpdbwpydpkbynndc`, sa-east-1). As migrações em `packages/db/supabase/migrations` já estão aplicadas nele.

- Todas as tabelas têm RLS. O painel usa a chave secreta no servidor; o login do Supabase fica guardado para quando houver mais pessoas (aí: criar o usuário em *Authentication → Users* e rodar `select private.grant_owner('email');`).
- Deixe *Allow new users to sign up* desligado em *Authentication → Sign In / Providers*.
- Testes do fluxo (rodam e desfazem tudo): `psql "$DATABASE_URL" -f packages/db/tests/fluxo_etapa1.sql` e `packages/db/tests/fluxo_etapa2a.sql`.
- Tipos: `pnpm db:types` (usa a CLI do Supabase logada).

## Deploy

- **Painel:** `pnpm --filter @haion/painel deploy` (ou Workers Builds na raiz do repositório: build `pnpm --filter @haion/painel exec opennextjs-cloudflare build`, deploy `pnpm --filter @haion/painel exec opennextjs-cloudflare deploy`). O Worker antigo `aion-painel` não é tocado.
- **Jobs:** em `jobs/`, `npx trigger.dev deploy`. Agendas: criar vagas pela cadência todo dia às 03:10 e varredura de prazos a cada 15 minutos (fuso de São Paulo). Os dois também rodam à mão na tela *Operação* do painel.
