# Etapa 1: base

O que a especificação pede (seção 23): repositório, migrações do banco, login, cadastro de cliente e ficha, cadência, calendário de vagas, registro de auditoria. Os alertas de prazo entraram junto, porque a cadência e as vagas dependem deles.

## Banco

Quatro migrações em `packages/db/supabase/migrations`:

1. **base**: dono único (`app_owners`, `private.is_owner()`, `private.grant_owner(email)`), preferências (`app_settings`) com os valores padrão da especificação.
2. **clientes**: árvore de nichos (Global > área > profissão > especialidade, com nó novo criado na hora por `ensure_niche_path`), clientes (fuso validado, cancelado não volta), ficha, produtos Duo e Editorial (o Duo só fica ativo depois da etapa 4), canais (@ normalizado e único por rede).
3. **agenda**: regras de cadência, ciclos semanais (semana começa na segunda, pode travar), vagas e peças com os estados da seção 16. As transições de estado são conferidas no banco; cada mudança vira uma linha em `piece_events`. Pausar o cliente pausa as peças e reativar devolve cada uma ao estado de antes; cancelar o cliente cancela as vagas não aprovadas. A view `slot_board` calcula "pendente" e "roteiro atrasado".
4. **auditoria e alertas**: `audit_events` (só acrescenta, gravado por gatilho em todas as tabelas de negócio e por `log_event` para visualizações), `alerts` com chave de deduplicação, `run_deadline_sweep` (prazo de roteiro chegando ou vencido, peça pendente; fecha sozinho o que deixou de valer).

Todas as tabelas têm RLS e só o dono acessa. `packages/db/tests/fluxo_etapa1.sql` testa o fluxo inteiro e desfaz tudo no fim.

## Cadência (`packages/agenda`)

- Cada produto tem quantidade por semana, dias de publicação, dia e hora dos roteiros e da entrega, no fuso do cliente (horário de verão incluído).
- Prazos da semana: tema até 7 dias antes da entrega, roteiros no dia configurado antes da entrega, vídeos prontos na entrega.
- As vagas das próximas 3 semanas ficam sempre criadas. Mudança de cadência vale só para semanas não travadas, nunca apaga peça começada, e a menos de 5 dias de uma entrega abre alerta para compensar ou pular.
- "Editar só esta semana" muda a quantidade da semana e a trava. Vaga extra ou peça manual, remarcar e pular também estão no painel.

## Painel (`apps/painel`)

Acesso por link secreto, sem login (decisão do Rubens; ver README), Início ("Esperando você", números, alertas), Clientes (lista, cadastro, ficha com abas por produto, Resultados e Cadastro), Calendário semanal com filtro por produto, Alertas, Operação (rodar varredura e cadência à mão), Preferências (valores com checagem de tipo) e Auditoria. Visual pelo manual: fundo #F8F8F6, ciano #4CD4D8, Plus Jakarta Sans e Inter Tight, menu lateral de 248 px.

## Jobs (`jobs`)

Trigger.dev v4: `criar-vagas-pela-cadencia` (todo dia às 03:10, São Paulo) e `varredura-de-prazos` (a cada 15 minutos). Se falharem, abrem alerta.

## Ficou para depois, de propósito

- Temas engatilhados e reserva de temas, roteiro, aprovação e Editorial completo: etapa 2.
- Custos do mês, tetos, `provider_requests`, exclusões por prazo: etapa 3 (o Início já tem o espaço).
- Ativar o Duo: etapa 4, depois do consentimento e do clone aprovado.
- Resultados e métricas: etapa 5.

## Verificado

- Migrações aplicadas no projeto `haion` e teste SQL do fluxo passando, inclusive o RLS para quem não é dono.
- 22 testes da cadência passando (prazos, fuso, horário de verão, reconciliação, travas).
- `next build` e `opennextjs-cloudflare build` passando; o Worker sobe com `wrangler dev`.
- Teste do acesso por link no Worker local: sem cookie vai para /acesso, código errado recusado, código certo lembra o aparelho, cookie forjado recusado.
- Teste no navegador (feito ainda com o login antigo): cadastro com Duo e Editorial, vagas das próximas semanas, editar e travar semana, pular, extra, mudar cadência (com alerta), Duo recusando ativação, calendário, pausar e reativar cliente, varredura, preferência inválida recusada, auditoria. Os dados de teste foram apagados depois.
