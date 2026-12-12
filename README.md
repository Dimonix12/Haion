# Haion

Plataforma de produção de conteúdo (Duo e Editorial) do Rubens. Esta versão cobre a **Etapa 1** da especificação da v1: base, login, clientes, produtos, canais, cadência, ciclos semanais, vagas, calendário, auditoria e alertas. Detalhes em [`docs/etapa-1.md`](docs/etapa-1.md).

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
cp apps/painel/.dev.vars.example apps/painel/.env.local   # preencha SUPABASE_PUBLISHABLE_KEY
pnpm dev                                                    # http://localhost:3000
pnpm test                                                   # testes da agenda
pnpm typecheck
```

Para ver como roda na Cloudflare: `cp apps/painel/.dev.vars.example apps/painel/.dev.vars`, preencha e rode `pnpm --filter @haion/painel preview`.

## Variáveis (nunca no código, no git ou no chat)

| Onde | Variável | Para quê |
| --- | --- | --- |
| Worker `haion-painel` (Cloudflare) | `SUPABASE_URL` | já vai no `wrangler.jsonc` |
| Worker `haion-painel` (Cloudflare) | `SUPABASE_PUBLISHABLE_KEY` | login e leitura com RLS (pode ser variável comum; não é segredo, mas fica fora do código) |
| Deploy na Cloudflare | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | só se o deploy for pela linha de comando; com Workers Builds ligado ao repositório, não precisa |
| Trigger.dev (dev e prod) | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | os jobs escrevem como sistema |
| Máquina que faz deploy dos jobs | `TRIGGER_PROJECT_REF`, `TRIGGER_SECRET_KEY` | `npx trigger.dev deploy` dentro de `jobs/` |

A chave secreta do Supabase **nunca** vai para o painel nem para o navegador.

## Banco (Supabase)

Projeto de desenvolvimento: `haion` (`zgfkhpdbwpydpkbynndc`, sa-east-1). As migrações em `packages/db/supabase/migrations` já estão aplicadas nele.

- Todas as tabelas têm RLS; só quem está em `app_owners` lê ou escreve.
- Dar acesso ao dono (uma vez): crie o usuário em *Authentication → Users* no painel do Supabase e rode no SQL Editor:
  ```sql
  select private.grant_owner('email-do-rubens@exemplo.com');
  ```
- Deixe *Allow new users to sign up* desligado em *Authentication → Sign In / Providers*.
- Teste do fluxo (roda e desfaz tudo): `psql "$DATABASE_URL" -f packages/db/tests/fluxo_etapa1.sql`.
- Tipos: `pnpm db:types` (usa a CLI do Supabase logada).

## Deploy

- **Painel:** `pnpm --filter @haion/painel deploy` (ou Workers Builds apontando para `apps/painel`, comando `pnpm deploy`). O Worker antigo `aion-painel` não é tocado.
- **Jobs:** em `jobs/`, `npx trigger.dev deploy`. Agendas: criar vagas pela cadência todo dia às 03:10 e varredura de prazos a cada 15 minutos (fuso de São Paulo). Os dois também rodam à mão na tela *Operação* do painel.
