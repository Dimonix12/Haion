// Regras puras da cadência (seção 6). Nada aqui fala com o banco.
import { DateTime } from "luxon";
import { addDiasISO, isoUTC, noDiaDaSemana, parseHora, toZone, weekStartOf } from "./tempo";

export interface RegraCadencia {
  /** Peças por semana. */
  piecesPerWeek: number;
  /** Dias de publicação (1 = segunda ... 7 = domingo). Vazio ou nulo: distribuição padrão. */
  publishWeekdays: number[] | null;
  /** "Roteiros prontos": dia e hora (padrão quinta, 9h). */
  scriptsDueWeekday: number;
  scriptsDueTime: string;
  /** "Vídeos prontos até" / "Peças prontas até": dia e hora da entrega D (padrão segunda, 12h). */
  deliveryWeekday: number;
  deliveryTime: string;
}

export interface ParametrosAgenda {
  /** Semanas à frente que a cadência mantém criadas (padrão 3). */
  weeksAhead: number;
  /** Tema escolhido N dias antes da entrega (padrão 7). */
  topicLeadDays: number;
  /** Mudança de cadência a menos de N dias de uma entrega gera alerta (padrão 5). */
  changeAlertDays: number;
}

export const PARAMETROS_PADRAO: ParametrosAgenda = {
  weeksAhead: 3,
  topicLeadDays: 7,
  changeAlertDays: 5,
};

export interface PrazosVaga {
  deliveryAt: string;
  scriptsDueAt: string;
  topicDueAt: string;
  /** Segunda-feira da semana da entrega, no fuso do cliente. */
  weekStart: string;
}

export interface PlanoSemana extends PrazosVaga {
  piecesPlanned: number;
  publishWeekdays: number[];
  /** Data prevista de publicação de cada posição (1..n). */
  slots: { position: number; publishOn: string }[];
}

/** Distribuição padrão dos dias de publicação quando a regra não fixa os dias. */
export function diasPadrao(n: number): number[] {
  switch (n) {
    case 0:
      return [];
    case 1:
      return [3];
    case 2:
      return [2, 4];
    case 3:
      return [1, 3, 5];
    case 4:
      return [1, 2, 4, 5];
    case 5:
      return [1, 2, 3, 4, 5];
    case 6:
      return [1, 2, 3, 4, 5, 6];
    default:
      return [1, 2, 3, 4, 5, 6, 7];
  }
}

/** Entrega D da semana que começa em `weekStart`. */
export function entregaDaSemana(weekStart: string, regra: RegraCadencia, tz: string): DateTime {
  return noDiaDaSemana(weekStart, regra.deliveryWeekday, regra.deliveryTime, tz);
}

/** O último "Roteiros prontos" antes da entrega (ex.: quinta 9h antes de segunda 12h). */
export function roteirosAntesDe(entrega: DateTime, regra: Pick<RegraCadencia, "scriptsDueWeekday" | "scriptsDueTime">): DateTime {
  const { hour, minute } = parseHora(regra.scriptsDueTime);
  for (let k = 0; k <= 7; k++) {
    const c = entrega.minus({ days: k }).set({ hour, minute, second: 0, millisecond: 0 });
    if (c.weekday === regra.scriptsDueWeekday && c < entrega) return c;
  }
  throw new Error("Não achei o prazo dos roteiros antes da entrega");
}

/** Prazos de uma vaga a partir da entrega D (vale para vaga da cadência, extra e remarcada). */
export function prazosPelaEntrega(
  entrega: DateTime,
  regra: Pick<RegraCadencia, "scriptsDueWeekday" | "scriptsDueTime">,
  params: Pick<ParametrosAgenda, "topicLeadDays">,
  tz: string,
): PrazosVaga {
  const d = entrega.setZone(tz);
  const roteiros = roteirosAntesDe(d, regra);
  const temaPelaRegra = d.minus({ days: params.topicLeadDays });
  const tema = temaPelaRegra < roteiros ? temaPelaRegra : roteiros;
  return {
    deliveryAt: isoUTC(d),
    scriptsDueAt: isoUTC(roteiros),
    topicDueAt: isoUTC(tema),
    weekStart: weekStartOf(d, tz),
  };
}

/** Datas previstas de publicação das n posições: nunca antes do dia da entrega. */
export function datasDePublicacao(weekStart: string, dias: number[], n: number, entrega: DateTime): string[] {
  if (n === 0) return [];
  const base = dias.length > 0 ? [...dias].sort((a, b) => a - b) : diasPadrao(n);
  const entregaISO = entrega.toISODate()!;
  const datas: string[] = [];
  for (let i = 0; i < n; i++) {
    const wd = base[i % base.length]!;
    const d = addDiasISO(weekStart, wd - 1);
    datas.push(d < entregaISO ? entregaISO : d);
  }
  return datas.sort();
}

/** Plano completo de uma semana. `override` vem de "Editar só esta semana". */
export function planejarSemana(
  weekStart: string,
  regra: RegraCadencia,
  tz: string,
  params: Pick<ParametrosAgenda, "topicLeadDays">,
  override?: { piecesPlanned: number; publishWeekdays: number[] },
): PlanoSemana {
  const entrega = entregaDaSemana(weekStart, regra, tz);
  const prazos = prazosPelaEntrega(entrega, regra, params, tz);
  const n = override?.piecesPlanned ?? regra.piecesPerWeek;
  const dias = override?.publishWeekdays?.length
    ? override.publishWeekdays
    : regra.publishWeekdays?.length
      ? regra.publishWeekdays
      : diasPadrao(n);
  const publicacoes = datasDePublicacao(weekStart, dias, n, entrega);
  return {
    ...prazos,
    weekStart,
    piecesPlanned: n,
    publishWeekdays: [...dias].sort((a, b) => a - b),
    slots: publicacoes.map((publishOn, i) => ({ position: i + 1, publishOn })),
  };
}

/**
 * Semanas que precisam existir agora: as próximas `weeksAhead` semanas cuja entrega ainda não passou,
 * dentro do contrato (entrega no início do contrato ou depois, e até o fim do contrato).
 */
export function semanasParaGarantir(
  agora: Date | string,
  regra: RegraCadencia,
  tz: string,
  params: Pick<ParametrosAgenda, "weeksAhead">,
  contrato: { startDate: string; endDate?: string | null },
): string[] {
  const agoraTz = toZone(agora, tz);
  const semanas: string[] = [];
  let ws = weekStartOf(agoraTz, tz);
  for (let i = 0; i < params.weeksAhead + 2 && semanas.length < params.weeksAhead; i++) {
    const entrega = entregaDaSemana(ws, regra, tz);
    const dia = entrega.toISODate()!;
    const dentro = dia >= contrato.startDate && (!contrato.endDate || dia <= contrato.endDate);
    if (entrega > agoraTz && dentro) semanas.push(ws);
    if (contrato.endDate && dia > contrato.endDate) break;
    ws = addDiasISO(ws, 7);
  }
  return semanas;
}

// ---------------------------------------------------------------------------
// Reconciliação de uma semana: quais vagas criar, cancelar ou reajustar.

/** Estados em que a peça ainda não começou: a vaga pode sair numa mudança de cadência. */
export const ESTADOS_NAO_COMECADOS = new Set(["planned", "topic_ready"]);

export interface VagaExistente {
  id: string;
  position: number;
  status: "active" | "skipped" | "cancelled";
  publishOn: string;
  deliveryAt: string;
  scriptsDueAt: string;
  topicDueAt: string;
  rescheduled: boolean;
  pieceState: string | null;
  piecePausedFrom?: string | null;
}

export interface Reconciliacao {
  criar: { position: number; publishOn: string }[];
  cancelar: string[];
  /** Vagas que deveriam sair mas a peça já começou: ficam, e o Rubens é avisado. */
  mantidasComecadas: string[];
  atualizar: { id: string; publishOn: string; deliveryAt: string; scriptsDueAt: string; topicDueAt: string }[];
}

export function vagaNaoComecada(v: Pick<VagaExistente, "pieceState" | "piecePausedFrom">): boolean {
  if (v.pieceState === null) return true;
  if (ESTADOS_NAO_COMECADOS.has(v.pieceState)) return true;
  return v.pieceState === "paused" && !!v.piecePausedFrom && ESTADOS_NAO_COMECADOS.has(v.piecePausedFrom);
}

export function reconciliarSemana(existentes: VagaExistente[], plano: PlanoSemana): Reconciliacao {
  // Vaga pulada conta como decisão tomada: ocupa a posição e não é recriada.
  const vivas = existentes.filter((v) => v.status !== "cancelled");
  const n = plano.piecesPlanned;
  const publicacaoDa = (pos: number) =>
    plano.slots[pos - 1]?.publishOn ?? plano.slots[plano.slots.length - 1]?.publishOn ?? plano.weekStart;

  const r: Reconciliacao = { criar: [], cancelar: [], mantidasComecadas: [], atualizar: [] };

  if (vivas.length < n) {
    const usadas = new Set(vivas.map((v) => v.position));
    let pos = 1;
    while (r.criar.length < n - vivas.length) {
      if (!usadas.has(pos)) r.criar.push({ position: pos, publishOn: publicacaoDa(pos) });
      pos++;
    }
  } else if (vivas.length > n) {
    const excesso = vivas.length - n;
    const ordem = [...vivas].sort((a, b) => b.position - a.position);
    // Primeiro saem as puladas (não custam nada), depois as ativas não começadas, da última para a primeira.
    for (const v of ordem.filter((v) => v.status === "skipped")) {
      if (r.cancelar.length >= excesso) break;
      r.cancelar.push(v.id);
    }
    for (const v of ordem.filter((v) => v.status === "active")) {
      if (r.cancelar.length >= excesso) break;
      if (vagaNaoComecada(v)) r.cancelar.push(v.id);
    }
    if (r.cancelar.length < excesso) {
      for (const v of ordem.filter((v) => v.status === "active" && !vagaNaoComecada(v))) {
        if (r.cancelar.length + r.mantidasComecadas.length >= excesso) break;
        r.mantidasComecadas.push(v.id);
      }
    }
  }

  const sai = new Set(r.cancelar);
  for (const v of vivas) {
    if (sai.has(v.id) || v.status !== "active" || v.rescheduled) continue;
    if (v.pieceState === "published" || v.pieceState === "completed") continue;
    const alvo = {
      publishOn: publicacaoDa(v.position),
      deliveryAt: plano.deliveryAt,
      scriptsDueAt: plano.scriptsDueAt,
      topicDueAt: plano.topicDueAt,
    };
    const mudou =
      v.publishOn !== alvo.publishOn ||
      !mesmoInstante(v.deliveryAt, alvo.deliveryAt) ||
      !mesmoInstante(v.scriptsDueAt, alvo.scriptsDueAt) ||
      !mesmoInstante(v.topicDueAt, alvo.topicDueAt);
    if (mudou) r.atualizar.push({ id: v.id, ...alvo });
  }
  return r;
}

export function mesmoInstante(a: string, b: string): boolean {
  return DateTime.fromISO(a).toMillis() === DateTime.fromISO(b).toMillis();
}

/** A mudança cai a menos de N dias da entrega? (gera alerta para o Rubens compensar ou pular) */
export function mudancaPertoDaEntrega(agora: Date | string, deliveryAt: string, params: Pick<ParametrosAgenda, "changeAlertDays">): boolean {
  const ag = typeof agora === "string" ? DateTime.fromISO(agora) : DateTime.fromJSDate(agora);
  const d = DateTime.fromISO(deliveryAt);
  return d > ag && d.diff(ag, "days").days < params.changeAlertDays;
}
