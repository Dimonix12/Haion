import { sincronizarTodos } from "@haion/agenda";
import { logger, schedules } from "@trigger.dev/sdk";
import { supabaseServico } from "../supabase";

/**
 * Varredura de prazos e pendências, a cada 15 minutos (seção 18.1).
 * Só marca e avisa: prazo de roteiro chegando ou vencido e vaga pendente. Nunca gera nada.
 * Em seguida roda a pauta: vaga sem tema no prazo recebe o próximo tema da fila ou da reserva.
 * Também mantém o projeto do Supabase (plano grátis) acordado.
 */
export const varreduraDePrazos = schedules.task({
  id: "varredura-de-prazos",
  cron: { pattern: "*/15 * * * *", timezone: "America/Sao_Paulo" },
  queue: { concurrencyLimit: 1 },
  run: async (payload) => {
    const db = supabaseServico();
    const { data, error } = await db.rpc("run_deadline_sweep", { p_now: payload.timestamp.toISOString() });
    if (error) throw new Error(`Varredura: ${error.message}`);
    // Pauta no prazo do tema (seção 7): fila do cliente e depois a reserva. Sem chamada paga.
    const pauta = await db.rpc("run_topic_autofill", { p_now: payload.timestamp.toISOString() });
    if (pauta.error) throw new Error(`Pauta: ${pauta.error.message}`);
    logger.info("Varredura feita", { resultado: data, pauta: pauta.data });
    return { varredura: data, pauta: pauta.data };
  },
});

/**
 * Cria as vagas pela cadência, mantendo sempre as próximas semanas (padrão 3) criadas, sem duplicar.
 * Roda de madrugada; o painel também roda o mesmo código quando o Rubens salva um cliente ou uma cadência.
 */
export const criarVagasPelaCadencia = schedules.task({
  id: "criar-vagas-pela-cadencia",
  cron: { pattern: "10 3 * * *", timezone: "America/Sao_Paulo" },
  queue: { concurrencyLimit: 1 },
  run: async (payload) => {
    const db = supabaseServico();
    const resultados = await sincronizarTodos(db, { agora: payload.timestamp });
    const erros = resultados.filter((r) => "erro" in r);
    const criadas = resultados.reduce((s, r) => s + ("semanas" in r ? r.semanas.reduce((a, w) => a + w.criadas, 0) : 0), 0);
    logger.info("Cadência conferida", { produtos: resultados.length, criadas, erros: erros.length });
    if (erros.length) {
      // Um cliente com erro não para os outros; o Rubens vê o alerta no painel.
      await db.rpc("raise_alert", {
        p_kind: "cadence_job_failed",
        p_title: "A criação de vagas falhou para alguns produtos",
        p_dedupe_key: `cadence_job_failed:${payload.timestamp.toISOString().slice(0, 10)}`,
        p_severity: "warning",
        p_body: erros.map((e) => ("erro" in e ? e.erro : "")).join(" | ").slice(0, 2000),
      });
    }
    return { produtos: resultados.length, criadas, erros: erros.length };
  },
});
