# Etapa 2: temas, roteiro, aprovação e Editorial

A etapa 2 entra em três partes, nesta ordem (seção 23 da especificação).

## 2a. Pauta manual e reserva de temas (feita)

**Banco** (`20261212230606_pauta.sql`):

- `topic_bank`: os temas. Com cliente, formam a fila dele; sem cliente, são a reserva de uma profissão (temas perenes, aprovados uma vez). Cada tema marca a origem: fixado pelo Rubens, pedido do cliente, material do cliente, reserva, motor ou notícia.
- `client_materials`: áudio, texto, transcrição ou tema livre enviados pelo cliente. Tema livre vira tema na hora; os outros viram temas quando o Rubens quebra o material (um por linha). Áudio fica esperando transcrição: a transcrição automática chega com a ElevenLabs, na etapa 4.
- `piece_sources`: fontes da vaga (link e/ou trecho). A conferência do roteiro (2b) usa estas fontes.
- `content_pieces.topic_id`: o tema da vaga.

**Regras** (seção 7):

- **Prioridade:** fixado ou pedido > motor > banco do cliente > reserva. Por enquanto vale a ordem da fila, que o Rubens arrasta.
- **Usar na vaga:**
  - um tema da reserva vira uma cópia do cliente, e a reserva continua intacta;
  - o mesmo tema não pode estar em duas vagas;
  - um tema usado não volta antes de 4 semanas (preferência `topic.reuse_weeks`).
- **Mudança de tema:** o tema só muda antes de o roteiro ser aprovado. Ao tirá-lo, ele volta para o topo da fila.
- **Cancelamento da peça:** o tema reservado volta para o banco.
- **Roteiro aprovado:** o tema passa a "usado".
- **Pauta automática** (`run_topic_autofill`):
  - roda junto da varredura de 15 minutos;
  - no prazo do tema, a vaga sem tema recebe o próximo da fila e, se a fila estiver vazia, o próximo da reserva;
  - se não houver nenhum, abre um alerta;
  - avisa antes do prazo quando o banco não cobre a semana.
  - Nada aqui é pago.

**Painel:**

- **Página do cliente:**
  - lista "Temas engatilhados", com arrastar para reordenar, "Usar na vaga", "Descartar" e "+ Tema";
  - "Material do cliente";
  - escolher, trocar ou tirar o tema no cartão da vaga.
- **Página da peça** (`/pecas/[id]`): tema, fontes e histórico.
- **Temas** (`/temas`): reserva por profissão.
- **Início:** vagas sem tema perto do prazo e reserva por aprovar.
- **Operação:** botão "Rodar pauta".

**Teste:** `psql "$DATABASE_URL" -f packages/db/tests/fluxo_etapa2a.sql` (roda e desfaz tudo).

## 2b. Roteiro (próxima)

Versões imutáveis do roteiro, com:

- 5 ganchos e 2 corpos;
- juiz de 0 a 10;
- conferência determinística: no máximo 8 palavras iguais à fonte, número só com fonte, palavras proibidas, duração de 25 a 90 s;
- até 3 novas gerações, depois "precisa de você";
- aprovação: editar depois de aprovado remove a aprovação.

A geração pelo Claude fica **desligada** até o Rubens colocar a `ANTHROPIC_API_KEY` no servidor e definir o teto de custo.

## 2c. Editorial (depois)

- Texto do carrossel e do LinkedIn.
- Modelos de arte em HTML/CSS com a marca do cliente.
- Render em PNG (1080×1350 e 1200×1200) e PDF, por navegador sem tela no Trigger.dev.
- Checagem de área segura, texto cortado, contraste e dimensões.
- Os arquivos vão para o R2, o que pede bucket e credenciais.
