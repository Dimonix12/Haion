# Haion

Plataforma de produção de conteúdo (Duo e Editorial) do Rubens. Esta versão cobre a **Etapa 1** da especificação da v1: base, acesso ao painel, clientes, produtos, canais, cadência, ciclos semanais, vagas, calendário, auditoria e alertas. Detalhes em [`docs/etapa-1.md`](docs/etapa-1.md).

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
cp apps/painel/.dev.vars.example apps/painel/.env.local   # preencha SUPABASE_SECRET_KEY e HAION_CODIGO_ACESSO
pnpm dev                                                    # http://localhost:3000
pnpm test                                                   # testes da agenda
pnpm typecheck
```

Para ver como roda na Cloudflare: `cp apps/painel/.dev.vars.example apps/painel/.dev.vars`, preencha e rode `pnpm --filter @haion/painel preview`.

## Acesso ao painel (sem login)

O painel é só do Rubens e abre por um **link secreto**: `https://<endereço do painel>/acesso#<código>`.
Ao abrir o link, o aparelho fica lembrado por um cookie assinado (renovado a cada visita). Sem o cookie, tudo redireciona para `/acesso`.

- O código fica só na Cloudflare, como segredo `HAION_CODIGO_ACESSO` (32 caracteres ou mais). Enquanto não houver código, o painel fica fechado e `/acesso` mostra um código novo, gerado no navegador, pronto para copiar.
- O código vai depois do `#`, então não aparece em logs nem é enviado para outros sites.
- Perdeu o aparelho ou vazou o link? Troque o `HAION_CODIGO_ACESSO` na Cloudflare: todos os aparelhos são desconectados e vale o link novo.
- "Esquecer este aparelho", no menu, tira o acesso só do aparelho atual.
- O painel fala com o banco pelo servidor, com a chave secreta do Supabase, que nunca vai ao navegador. A auditoria registra as ações do painel como do Rubens e as dos jobs como do sistema.
- Se um dia outras pessoas usarem o painel, volta o login do Supabase (as tabelas `app_owners` e as regras de RLS continuam prontas).

## Variáveis (nunca no código, no git ou no chat)

| Onde | Variável | Para quê |
| --- | --- | --- |
| Worker `haion-painel` (Cloudflare) | `SUPABASE_URL` | já vai no `wrangler.jsonc` |
| Worker `haion-painel` (Cloudflare), como **Secret** | `SUPABASE_SECRET_KEY` | o painel lê e grava no banco pelo servidor |
| Worker `haion-painel` (Cloudflare), como **Secret** | `HAION_CODIGO_ACESSO` | o código do link de acesso |
| Deploy na Cloudflare | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | só se o deploy for pela linha de comando; com Workers Builds ligado ao repositório, não precisa |
| Trigger.dev (dev e prod) | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | os jobs escrevem como sistema |
| Máquina que faz deploy dos jobs | `TRIGGER_PROJECT_REF`, `TRIGGER_SECRET_KEY` | `npx trigger.dev deploy` dentro de `jobs/` |

As chaves secretas **nunca** vão para o navegador.

## Banco (Supabase)

Projeto de desenvolvimento: `haion` (`zgfkhpdbwpydpkbynndc`, sa-east-1). As migrações em `packages/db/supabase/migrations` já estão aplicadas nele.

- Todas as tabelas têm RLS. O painel usa a chave secreta no servidor; o login do Supabase fica guardado para quando houver mais pessoas (aí: criar o usuário em *Authentication → Users* e rodar `select private.grant_owner('email');`).
- Deixe *Allow new users to sign up* desligado em *Authentication → Sign In / Providers*.
- Teste do fluxo (roda e desfaz tudo): `psql "$DATABASE_URL" -f packages/db/tests/fluxo_etapa1.sql`.
- Tipos: `pnpm db:types` (usa a CLI do Supabase logada).

## Deploy

- **Painel:** `pnpm --filter @haion/painel deploy` (ou Workers Builds apontando para `apps/painel`, comando `pnpm deploy`). O Worker antigo `aion-painel` não é tocado.
- **Jobs:** em `jobs/`, `npx trigger.dev deploy`. Agendas: criar vagas pela cadência todo dia às 03:10 e varredura de prazos a cada 15 minutos (fuso de São Paulo). Os dois também rodam à mão na tela *Operação* do painel.
