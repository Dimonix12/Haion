// Aplica a cadência no banco. Usado pelo painel (com a sessão do Rubens) e pelo Trigger.dev (chave de serviço).
// Idempotente: rodar duas vezes não duplica nada (o banco garante uma vaga por posição e uma peça ativa por vaga).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Row } from "@haion/db";
import { DateTime } from "luxon";
import {
  PARAMETROS_PADRAO,
  mudancaPertoDaEntrega,
  planejarSemana,
  prazosPelaEntrega,
  reconciliarSemana,
  semanasParaGarantir,
  type ParametrosAgenda,
  type PlanoSemana,
  type RegraCadencia,
  type VagaExistente,
} from "./cadencia";
import { toZone } from "./tempo";

export type Db = SupabaseClient<Database>;

export interface ResumoSemana {
  cycleId: string;
  weekStart: string;
  criadas: number;
  canceladas: number;
  atualizadas: number;
  mantidasComecadas: number;
  alertou: boolean;
}

export interface ResumoProduto {
  clientProductId: string;
  pulado?: string;
  semanas: ResumoSemana[];
}

function falhou(contexto: string, error: { message: string } | null): asserts error is null {
  if (error) throw new Error(`${contexto}: ${error.message}`);
}

export async function lerParametros(db: Db): Promise<ParametrosAgenda> {
  const { data, error } = await db
    .from("app_settings")
    .select("key, value")
    .in("key", ["cadence.weeks_ahead", "topic.lead_days", "cadence.change_alert_days"]);
  falhou("Lendo configurações", error);
  const v = new Map((data ?? []).map((r) => [r.key, Number(r.value)]));
  const num = (k: string, padrao: number) => {
    const x = v.get(k);
    return typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : padrao;
  };
  return {
    weeksAhead: num("cadence.weeks_ahead", PARAMETROS_PADRAO.weeksAhead),
    topicLeadDays: num("topic.lead_days", PARAMETROS_PADRAO.topicLeadDays),
    changeAlertDays: num("cadence.change_alert_days", PARAMETROS_PADRAO.changeAlertDays),
  };
}

export function regraDaLinha(r: Row<"cadence_rules">): RegraCadencia {
  return {
    piecesPerWeek: r.pieces_per_week,
    publishWeekdays: r.publish_weekdays,
    scriptsDueWeekday: r.scripts_due_weekday,
    scriptsDueTime: r.scripts_due_time,
    deliveryWeekday: r.delivery_weekday,
    deliveryTime: r.delivery_time,
  };
}

async function carregarProduto(db: Db, clientProductId: string) {
  const { data, error } = await db
    .from("client_products")
    .select("id, client_id, product, status, clients!inner(id, display_name, timezone, status, start_date, contract_end_date), cadence_rules(*)")
    .eq("id", clientProductId)
    .single();
  falhou("Lendo produto do cliente", error);
  const cliente = Array.isArray(data.clients) ? data.clients[0] : data.clients;
  const regraLinha = Array.isArray(data.cadence_rules) ? data.cadence_rules[0] : data.cadence_rules;
  if (!cliente) throw new Error("Cliente do produto não encontrado");
  return { produto: data, cliente, regraLinha: regraLinha ?? null };
}

async function vagasDaSemana(db: Db, cycleId: string): Promise<VagaExistente[]> {
  const { data, error } = await db
    .from("content_slots")
    .select("id, position, status, publish_on, delivery_at, scripts_due_at, topic_due_at, rescheduled_from, content_pieces(state, paused_from)")
    .eq("cycle_id", cycleId)
    .eq("kind", "cadence");
  falhou("Lendo vagas da semana", error);
  return (data ?? []).map((s) => {
    const pecas = (s.content_pieces ?? []) as { state: string; paused_from: string | null }[];
    const ativa = pecas.find((p) => p.state !== "cancelled") ?? null;
    return {
      id: s.id,
      position: s.position ?? 0,
      status: s.status,
      publishOn: s.publish_on,
      deliveryAt: s.delivery_at,
      scriptsDueAt: s.scripts_due_at,
      topicDueAt: s.topic_due_at,
      rescheduled: s.rescheduled_from !== null,
      pieceState: ativa?.state ?? null,
      piecePausedFrom: ativa?.paused_from ?? null,
    };
  });
}

async function aplicarSemana(
  db: Db,
  ctx: { clientId: string; clientProductId: string; clientName: string; product: string; tz: string },
  cycleId: string,
  plano: PlanoSemana,
  params: ParametrosAgenda,
  agora: Date,
  avisarMudanca: boolean,
): Promise<ResumoSemana> {
  const existentes = await vagasDaSemana(db, cycleId);
  const r = reconciliarSemana(existentes, plano);

  let criadas = 0;
  for (const nova of r.criar) {
    const { error } = await db.from("content_slots").insert({
      client_id: ctx.clientId,
      client_product_id: ctx.clientProductId,
      product: ctx.product as Database["public"]["Enums"]["product_kind"],
      cycle_id: cycleId,
      kind: "cadence",
      position: nova.position,
      week_start: plano.weekStart,
      publish_on: nova.publishOn,
      delivery_at: plano.deliveryAt,
      scripts_due_at: plano.scriptsDueAt,
      topic_due_at: plano.topicDueAt,
    });
    // 23505: outra execução criou a mesma posição ao mesmo tempo. Já está feito.
    if (error && error.code !== "23505") falhou("Criando vaga", error);
    if (!error) criadas++;
  }

  let canceladas = 0;
  const puladas = new Set(existentes.filter((v) => v.status === "skipped").map((v) => v.id));
  const cancelarPuladas = r.cancelar.filter((id) => puladas.has(id));
  const cancelarAtivas = r.cancelar.filter((id) => !puladas.has(id));
  if (cancelarPuladas.length) {
    const { error, count } = await db
      .from("content_slots")
      .update({ status: "cancelled", status_reason: "Mudança de cadência" }, { count: "exact" })
      .in("id", cancelarPuladas)
      .eq("status", "skipped");
    falhou("Cancelando vagas puladas", error);
    canceladas += count ?? 0;
  }
  let mantidas = r.mantidasComecadas.length;
  if (cancelarAtivas.length) {
    const { data, error } = await db.rpc("cancel_unstarted_slots", {
      p_slot_ids: cancelarAtivas,
      p_reason: "Mudança de cadência",
    });
    falhou("Cancelando vagas", error);
    const feitas = (data ?? []).length;
    canceladas += feitas;
    // Peça que começou entre a leitura e o cancelamento fica, e conta como mantida.
    mantidas += cancelarAtivas.length - feitas;
  }

  for (const u of r.atualizar) {
    const { error } = await db
      .from("content_slots")
      .update({
        publish_on: u.publishOn,
        delivery_at: u.deliveryAt,
        scripts_due_at: u.scriptsDueAt,
        topic_due_at: u.topicDueAt,
        week_start: plano.weekStart,
      })
      .eq("id", u.id)
      .eq("status", "active")
      .is("rescheduled_from", null);
    falhou("Atualizando vaga", error);
  }

  const mexeu = criadas + canceladas + r.atualizar.length > 0 || mantidas > 0;
  let alertou = false;
  if (avisarMudanca && mexeu && mudancaPertoDaEntrega(agora, plano.deliveryAt, params)) {
    const entrega = DateTime.fromISO(plano.deliveryAt).setZone(ctx.tz).toFormat("dd/MM HH:mm");
    const { error } = await db.rpc("raise_alert", {
      p_kind: "cadence_change_near_delivery",
      p_title: `Cadência mudou a menos de ${params.changeAlertDays} dias da entrega`,
      p_dedupe_key: `cadence_change_near_delivery:${cycleId}`,
      p_severity: "warning",
      p_body: `${ctx.clientName} · entrega ${entrega}: ${criadas} vaga(s) nova(s), ${canceladas} cancelada(s). Compense ou pule.`,
      p_client_id: ctx.clientId,
    });
    falhou("Abrindo alerta", error);
    alertou = true;
  }
  if (mantidas > 0) {
    const { error } = await db.rpc("raise_alert", {
      p_kind: "cadence_reduction_blocked",
      p_title: "Cadência reduzida, mas há peças já começadas na semana",
      p_dedupe_key: `cadence_reduction_blocked:${cycleId}`,
      p_severity: "warning",
      p_body: `${ctx.clientName} · semana de ${plano.weekStart}: ${mantidas} peça(s) começada(s) não foram apagadas. Decida se pula.`,
      p_client_id: ctx.clientId,
    });
    falhou("Abrindo alerta", error);
    alertou = true;
  }

  return { cycleId, weekStart: plano.weekStart, criadas, canceladas, atualizadas: r.atualizar.length, mantidasComecadas: mantidas, alertou };
}

/** Garante as próximas semanas de um produto do cliente e ajusta as semanas não travadas à regra atual. */
export async function sincronizarProduto(
  db: Db,
  clientProductId: string,
  opcoes: { agora?: Date; params?: ParametrosAgenda } = {},
): Promise<ResumoProduto> {
  const agora = opcoes.agora ?? new Date();
  const params = opcoes.params ?? (await lerParametros(db));
  const { produto, cliente, regraLinha } = await carregarProduto(db, clientProductId);
  const resumo: ResumoProduto = { clientProductId, semanas: [] };

  if (!regraLinha) return { ...resumo, pulado: "sem regra de cadência" };
  if (cliente.status === "paused" || cliente.status === "cancelled") return { ...resumo, pulado: `cliente ${cliente.status}` };
  if (produto.status === "paused") return { ...resumo, pulado: "produto pausado" };

  const regra = regraDaLinha(regraLinha);
  const tz = cliente.timezone;
  const ctx = { clientId: cliente.id, clientProductId, clientName: cliente.display_name, product: produto.product, tz };

  // Semanas a garantir + semanas futuras já criadas (para refletir uma mudança de regra nelas também).
  const garantir = semanasParaGarantir(agora, regra, tz, params, {
    startDate: cliente.start_date,
    endDate: cliente.contract_end_date,
  });
  const { data: ciclos, error } = await db
    .from("weekly_cycles")
    .select("*")
    .eq("client_product_id", clientProductId)
    .gt("delivery_at", agora.toISOString());
  falhou("Lendo semanas", error);
  const porSemana = new Map((ciclos ?? []).map((c) => [c.week_start, c]));
  const semanas = [...new Set([...garantir, ...porSemana.keys()])].sort();

  for (const ws of semanas) {
    const existente = porSemana.get(ws);
    if (existente?.is_locked) continue; // semana travada não muda quando a cadência muda
    const plano = planejarSemana(ws, regra, tz, params);
    let cycleId: string;
    let avisar = false;
    if (!existente) {
      if (!garantir.includes(ws)) continue;
      const { data, error: e } = await db
        .from("weekly_cycles")
        .insert({
          client_id: cliente.id,
          client_product_id: clientProductId,
          product: produto.product,
          week_start: ws,
          topic_due_at: plano.topicDueAt,
          scripts_due_at: plano.scriptsDueAt,
          delivery_at: plano.deliveryAt,
          pieces_planned: plano.piecesPlanned,
          publish_weekdays: plano.publishWeekdays,
        })
        .select("id")
        .single();
      if (e?.code === "23505") {
        const { data: d2, error: e2 } = await db
          .from("weekly_cycles")
          .select("id, is_locked")
          .eq("client_product_id", clientProductId)
          .eq("week_start", ws)
          .single();
        falhou("Relendo semana", e2);
        if (d2.is_locked) continue;
        cycleId = d2.id;
      } else {
        falhou("Criando semana", e);
        cycleId = data!.id;
      }
    } else {
      cycleId = existente.id;
      avisar = true; // semana já existia: qualquer mudança é mudança de cadência
      const mudou =
        existente.pieces_planned !== plano.piecesPlanned ||
        existente.publish_weekdays.join(",") !== plano.publishWeekdays.join(",") ||
        Date.parse(existente.delivery_at) !== Date.parse(plano.deliveryAt) ||
        Date.parse(existente.scripts_due_at) !== Date.parse(plano.scriptsDueAt) ||
        Date.parse(existente.topic_due_at) !== Date.parse(plano.topicDueAt);
      if (mudou) {
        const { error: e } = await db
          .from("weekly_cycles")
          .update({
            pieces_planned: plano.piecesPlanned,
            publish_weekdays: plano.publishWeekdays,
            delivery_at: plano.deliveryAt,
            scripts_due_at: plano.scriptsDueAt,
            topic_due_at: plano.topicDueAt,
          })
          .eq("id", cycleId)
          .eq("is_locked", false);
        falhou("Atualizando semana", e);
      }
    }
    resumo.semanas.push(await aplicarSemana(db, ctx, cycleId, plano, params, agora, avisar));
  }
  return resumo;
}

export async function sincronizarCliente(db: Db, clientId: string, opcoes: { agora?: Date } = {}) {
  const params = await lerParametros(db);
  const { data, error } = await db.from("client_products").select("id").eq("client_id", clientId);
  falhou("Lendo produtos", error);
  const out: ResumoProduto[] = [];
  for (const p of data ?? []) out.push(await sincronizarProduto(db, p.id, { ...opcoes, params }));
  return out;
}

/** Varredura diária: todos os clientes em onboarding ou ativos. Um erro num cliente não para os outros. */
export async function sincronizarTodos(db: Db, opcoes: { agora?: Date } = {}) {
  const params = await lerParametros(db);
  const { data, error } = await db
    .from("client_products")
    .select("id, clients!inner(status)")
    .in("clients.status", ["onboarding", "active"])
    .neq("status", "paused");
  falhou("Lendo produtos ativos", error);
  const resultados: (ResumoProduto | { clientProductId: string; erro: string })[] = [];
  for (const p of data ?? []) {
    try {
      resultados.push(await sincronizarProduto(db, p.id, { ...opcoes, params }));
    } catch (e) {
      resultados.push({ clientProductId: p.id, erro: e instanceof Error ? e.message : String(e) });
    }
  }
  return resultados;
}

/** "Editar só esta semana": muda quantidade ou dias só daquela semana, e a trava. */
export async function editarSemana(
  db: Db,
  cycleId: string,
  mudanca: { piecesPlanned: number; publishWeekdays: number[] },
  opcoes: { agora?: Date } = {},
): Promise<ResumoSemana> {
  const agora = opcoes.agora ?? new Date();
  if (!Number.isInteger(mudanca.piecesPlanned) || mudanca.piecesPlanned < 0 || mudanca.piecesPlanned > 14) {
    throw new Error("Quantidade da semana deve ficar entre 0 e 14");
  }
  const params = await lerParametros(db);
  const { data: ciclo, error } = await db.from("weekly_cycles").select("*").eq("id", cycleId).single();
  falhou("Lendo semana", error);
  const { produto, cliente, regraLinha } = await carregarProduto(db, ciclo.client_product_id);
  if (!regraLinha) throw new Error("Produto sem regra de cadência");
  if (Date.parse(ciclo.delivery_at) <= agora.getTime()) throw new Error("Semana com entrega já passada não muda");
  const regra = regraDaLinha(regraLinha);
  const tz = cliente.timezone;
  // Prazos da semana ficam como estão; muda só quantidade e dias.
  const base = planejarSemana(ciclo.week_start, regra, tz, params, mudanca);
  const plano: PlanoSemana = {
    ...base,
    deliveryAt: ciclo.delivery_at,
    scriptsDueAt: ciclo.scripts_due_at,
    topicDueAt: ciclo.topic_due_at,
  };
  const { error: e } = await db
    .from("weekly_cycles")
    .update({
      pieces_planned: plano.piecesPlanned,
      publish_weekdays: plano.publishWeekdays,
      is_custom: true,
      is_locked: true,
    })
    .eq("id", cycleId);
  falhou("Salvando semana", e);
  const ctx = { clientId: cliente.id, clientProductId: ciclo.client_product_id, clientName: cliente.display_name, product: produto.product, tz };
  return aplicarSemana(db, ctx, cycleId, plano, params, agora, true);
}

export async function travarSemana(db: Db, cycleId: string, travada: boolean) {
  const { error } = await db.from("weekly_cycles").update({ is_locked: travada }).eq("id", cycleId);
  falhou("Travando semana", error);
}

/** Converte "AAAA-MM-DDTHH:mm" no fuso do cliente para o instante. */
export function instanteLocal(local: string, tz: string): DateTime {
  const dt = DateTime.fromISO(local, { zone: tz });
  if (!dt.isValid) throw new Error(`Data inválida: ${local}`);
  return dt;
}

/** Peça extra (avulsa, com data própria) ou manual: cria a vaga fora da cadência, com a peça. */
export async function criarVagaAvulsa(
  db: Db,
  entrada: {
    clientProductId: string;
    kind: "extra" | "manual";
    entregaLocal: string;
    publicacao?: string | null;
    titulo?: string | null;
    notas?: string | null;
  },
  opcoes: { agora?: Date } = {},
) {
  const agora = opcoes.agora ?? new Date();
  const params = await lerParametros(db);
  const { produto, cliente, regraLinha } = await carregarProduto(db, entrada.clientProductId);
  if (cliente.status === "cancelled") throw new Error("Cliente cancelado");
  const tz = cliente.timezone;
  const entrega = instanteLocal(entrada.entregaLocal, tz);
  if (entrega.toMillis() <= agora.getTime()) throw new Error("A entrega precisa ser no futuro");
  const regra = regraLinha
    ? regraDaLinha(regraLinha)
    : { scriptsDueWeekday: 4, scriptsDueTime: "09:00" };
  const prazos = prazosPelaEntrega(entrega, regra, params, tz);
  const publicacao = entrada.publicacao || entrega.toISODate()!;
  if (publicacao < entrega.toISODate()!) throw new Error("A publicação não pode ser antes da entrega");
  const titulo = entrada.titulo?.trim() || null;
  const { data, error } = await db
    .from("content_slots")
    .insert({
      client_id: cliente.id,
      client_product_id: entrada.clientProductId,
      product: produto.product,
      kind: entrada.kind,
      week_start: prazos.weekStart,
      publish_on: publicacao,
      delivery_at: prazos.deliveryAt,
      scripts_due_at: prazos.scriptsDueAt,
      topic_due_at: prazos.topicDueAt,
      title: titulo,
      notes: entrada.notas?.trim() || null,
    })
    .select("id")
    .single();
  falhou("Criando vaga", error);
  if (titulo) {
    // O título dado pelo Rubens vira o tema da peça.
    const { error: e } = await db
      .from("content_pieces")
      .update({ topic_title: titulo, state: "topic_ready" })
      .eq("slot_id", data.id)
      .eq("state", "planned");
    falhou("Definindo tema", e);
  }
  return data.id;
}

/** Remarca a entrega de uma vaga (e recalcula os prazos dela). */
export async function remarcarVaga(
  db: Db,
  slotId: string,
  entrada: { entregaLocal: string; publicacao?: string | null },
  opcoes: { agora?: Date } = {},
) {
  const agora = opcoes.agora ?? new Date();
  const params = await lerParametros(db);
  const { data: vaga, error } = await db.from("content_slots").select("*").eq("id", slotId).single();
  falhou("Lendo vaga", error);
  if (vaga.status !== "active") throw new Error("Só vaga ativa pode ser remarcada");
  const { cliente, regraLinha } = await carregarProduto(db, vaga.client_product_id);
  const tz = cliente.timezone;
  const entrega = instanteLocal(entrada.entregaLocal, tz);
  if (entrega.toMillis() <= agora.getTime()) throw new Error("A nova entrega precisa ser no futuro");
  const regra = regraLinha ? regraDaLinha(regraLinha) : { scriptsDueWeekday: 4, scriptsDueTime: "09:00" };
  const prazos = prazosPelaEntrega(entrega, regra, params, tz);
  const publicacao = entrada.publicacao || entrega.toISODate()!;
  if (publicacao < entrega.toISODate()!) throw new Error("A publicação não pode ser antes da entrega");
  const { error: e } = await db
    .from("content_slots")
    .update({
      delivery_at: prazos.deliveryAt,
      scripts_due_at: prazos.scriptsDueAt,
      topic_due_at: prazos.topicDueAt,
      week_start: prazos.weekStart,
      publish_on: publicacao,
      rescheduled_from: vaga.rescheduled_from ?? vaga.delivery_at,
    })
    .eq("id", slotId);
  falhou("Remarcando vaga", e);
}

export async function pularVaga(db: Db, slotId: string, motivo?: string | null) {
  const { error } = await db
    .from("content_slots")
    .update({ status: "skipped", status_reason: motivo?.trim() || "Pulada pelo Rubens" })
    .eq("id", slotId)
    .eq("status", "active");
  falhou("Pulando vaga", error);
}

/** Semana (segunda-feira) de hoje no fuso dado: atalho para o calendário. */
export function semanaAtual(tz: string, agora: Date = new Date()): string {
  const d = toZone(agora, tz);
  return d.minus({ days: d.weekday - 1 }).toISODate()!;
}
