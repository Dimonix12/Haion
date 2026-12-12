import { describe, expect, it } from "vitest";
import {
  datasDePublicacao,
  diasPadrao,
  entregaDaSemana,
  mudancaPertoDaEntrega,
  planejarSemana,
  prazosPelaEntrega,
  reconciliarSemana,
  semanasParaGarantir,
  type RegraCadencia,
  type VagaExistente,
} from "../src/cadencia";
import { weekStartOf } from "../src/tempo";
import { DateTime } from "luxon";

const SP = "America/Sao_Paulo";
const PARAMS = { weeksAhead: 3, topicLeadDays: 7, changeAlertDays: 5 };
const PADRAO: RegraCadencia = {
  piecesPerWeek: 2,
  publishWeekdays: null,
  scriptsDueWeekday: 4,
  scriptsDueTime: "09:00",
  deliveryWeekday: 1,
  deliveryTime: "12:00",
};

describe("prazos da semana", () => {
  it("segunda 12h de entrega, quinta 9h de roteiros e tema em D menos 7, no fuso de São Paulo", () => {
    const p = planejarSemana("2026-12-14", PADRAO, SP, PARAMS);
    expect(p.deliveryAt).toBe("2026-12-14T15:00:00Z");
    expect(p.scriptsDueAt).toBe("2026-12-10T12:00:00Z");
    expect(p.topicDueAt).toBe("2026-12-07T15:00:00Z");
    expect(p.slots).toEqual([
      { position: 1, publishOn: "2026-12-15" },
      { position: 2, publishOn: "2026-12-17" },
    ]);
  });

  it("roteiros no mesmo dia da entrega quando a hora vem antes", () => {
    const regra = { ...PADRAO, deliveryWeekday: 4, deliveryTime: "18:00", scriptsDueWeekday: 4, scriptsDueTime: "09:00" };
    const p = planejarSemana("2026-12-14", regra, SP, PARAMS);
    expect(p.deliveryAt).toBe("2026-12-17T21:00:00Z");
    expect(p.scriptsDueAt).toBe("2026-12-17T12:00:00Z");
  });

  it("roteiros na semana anterior quando o mesmo dia teria hora depois da entrega; tema nunca depois dos roteiros", () => {
    const regra = { ...PADRAO, scriptsDueWeekday: 1, scriptsDueTime: "13:00" };
    const p = planejarSemana("2026-12-14", regra, SP, PARAMS);
    expect(p.scriptsDueAt).toBe("2026-12-07T16:00:00Z");
    expect(Date.parse(p.topicDueAt)).toBeLessThanOrEqual(Date.parse(p.scriptsDueAt));
  });

  it("respeita horário de verão de outro fuso", () => {
    const ny = "America/New_York";
    const p = planejarSemana("2027-03-15", PADRAO, ny, PARAMS);
    expect(p.deliveryAt).toBe("2027-03-15T16:00:00Z"); // já em horário de verão
    expect(p.scriptsDueAt).toBe("2027-03-11T14:00:00Z"); // ainda no horário padrão
    expect(p.topicDueAt).toBe("2027-03-08T17:00:00Z"); // D menos 7 dias de calendário, 12h locais (horário padrão)
  });

  it("vaga avulsa: prazos a partir de qualquer entrega", () => {
    const entrega = DateTime.fromISO("2026-12-23T10:00", { zone: SP });
    const p = prazosPelaEntrega(entrega, PADRAO, PARAMS, SP);
    expect(p.weekStart).toBe("2026-12-21");
    expect(p.scriptsDueAt).toBe("2026-12-17T12:00:00Z");
    expect(p.topicDueAt).toBe("2026-12-16T13:00:00Z");
  });
});

describe("dias de publicação", () => {
  it("distribuição padrão", () => {
    expect(diasPadrao(1)).toEqual([3]);
    expect(diasPadrao(2)).toEqual([2, 4]);
    expect(diasPadrao(3)).toEqual([1, 3, 5]);
    expect(diasPadrao(9)).toHaveLength(7);
  });

  it("nunca antes do dia da entrega", () => {
    const entrega = entregaDaSemana("2026-12-14", { ...PADRAO, deliveryWeekday: 3 }, SP);
    expect(datasDePublicacao("2026-12-14", [1, 5], 2, entrega)).toEqual(["2026-12-16", "2026-12-18"]);
  });

  it("mais peças que dias: repete os dias", () => {
    const entrega = entregaDaSemana("2026-12-14", PADRAO, SP);
    expect(datasDePublicacao("2026-12-14", [2], 3, entrega)).toEqual(["2026-12-15", "2026-12-15", "2026-12-15"]);
  });
});

describe("semanas para garantir", () => {
  it("as próximas 3 semanas com entrega ainda por vir", () => {
    const sabado = "2026-12-12T18:00:00Z";
    expect(semanasParaGarantir(sabado, PADRAO, SP, PARAMS, { startDate: "2026-12-01" })).toEqual([
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
  });

  it("inclui a semana corrente se a entrega ainda não passou", () => {
    const segundaCedo = "2026-12-14T13:00:00Z"; // 10h em São Paulo
    expect(semanasParaGarantir(segundaCedo, PADRAO, SP, PARAMS, { startDate: "2026-12-01" })[0]).toBe("2026-12-14");
    const segundaTarde = "2026-12-14T16:00:00Z"; // 13h
    expect(semanasParaGarantir(segundaTarde, PADRAO, SP, PARAMS, { startDate: "2026-12-01" })[0]).toBe("2026-12-21");
  });

  it("respeita início e fim do contrato", () => {
    const agora = "2026-12-12T18:00:00Z";
    expect(semanasParaGarantir(agora, PADRAO, SP, PARAMS, { startDate: "2026-12-20" })).toEqual([
      "2026-12-21",
      "2026-12-28",
      "2027-01-04",
    ]);
    expect(semanasParaGarantir(agora, PADRAO, SP, PARAMS, { startDate: "2026-12-01", endDate: "2026-12-25" })).toEqual([
      "2026-12-14",
      "2026-12-21",
    ]);
  });

  it("semana de um instante no fuso do cliente", () => {
    // domingo 23h em São Paulo já é segunda em UTC
    expect(weekStartOf("2026-12-14T02:00:00Z", SP)).toBe("2026-12-07");
  });
});

function vaga(p: Partial<VagaExistente> & Pick<VagaExistente, "id" | "position">): VagaExistente {
  const plano = planejarSemana("2026-12-14", PADRAO, SP, PARAMS);
  return {
    status: "active",
    publishOn: plano.slots[p.position - 1]?.publishOn ?? "2026-12-17",
    deliveryAt: plano.deliveryAt,
    scriptsDueAt: plano.scriptsDueAt,
    topicDueAt: plano.topicDueAt,
    rescheduled: false,
    pieceState: "planned",
    ...p,
  };
}

describe("reconciliação da semana", () => {
  const plano = (n: number, dias: number[] | null = null) =>
    planejarSemana("2026-12-14", { ...PADRAO, piecesPerWeek: n, publishWeekdays: dias }, SP, PARAMS);

  it("semana nova cria todas as posições", () => {
    const r = reconciliarSemana([], plano(2));
    expect(r.criar).toEqual([
      { position: 1, publishOn: "2026-12-15" },
      { position: 2, publishOn: "2026-12-17" },
    ]);
    expect(r.cancelar).toEqual([]);
  });

  it("rodar de novo não cria nada", () => {
    const r = reconciliarSemana([vaga({ id: "a", position: 1 }), vaga({ id: "b", position: 2 })], plano(2));
    expect(r).toEqual({ criar: [], cancelar: [], mantidasComecadas: [], atualizar: [] });
  });

  it("reduzir cancela as não começadas, da última para a primeira", () => {
    const r = reconciliarSemana(
      [vaga({ id: "a", position: 1 }), vaga({ id: "b", position: 2 }), vaga({ id: "c", position: 3 })],
      plano(1),
    );
    expect(r.cancelar).toEqual(["c", "b"]);
  });

  it("peça começada nunca é apagada; se não der para reduzir, avisa", () => {
    const r = reconciliarSemana(
      [
        vaga({ id: "a", position: 1, pieceState: "awaiting_script_approval" }),
        vaga({ id: "b", position: 2, pieceState: "script_approved" }),
      ],
      plano(0),
    );
    expect(r.cancelar).toEqual([]);
    expect(r.mantidasComecadas).toEqual(["b", "a"]);
  });

  it("mantém a começada e tira a não começada mesmo em posição menor", () => {
    const r = reconciliarSemana(
      [vaga({ id: "a", position: 1 }), vaga({ id: "b", position: 2, pieceState: "script_generating" })],
      plano(1),
    );
    expect(r.cancelar).toEqual(["a"]);
    expect(r.mantidasComecadas).toEqual([]);
  });

  it("peça pausada que não tinha começado pode sair", () => {
    const r = reconciliarSemana(
      [vaga({ id: "a", position: 1 }), vaga({ id: "b", position: 2, pieceState: "paused", piecePausedFrom: "topic_ready" })],
      plano(1),
    );
    expect(r.cancelar).toEqual(["b"]);
  });

  it("vaga pulada conta na semana e é a primeira a sair", () => {
    const vagas = [vaga({ id: "a", position: 1 }), vaga({ id: "b", position: 2, status: "skipped", pieceState: null })];
    expect(reconciliarSemana(vagas, plano(2)).criar).toEqual([]);
    expect(reconciliarSemana(vagas, plano(1)).cancelar).toEqual(["b"]);
  });

  it("aumentar preenche a posição livre", () => {
    const r = reconciliarSemana(
      [vaga({ id: "a", position: 1 }), vaga({ id: "x", position: 2, status: "cancelled" }), vaga({ id: "c", position: 3 })],
      plano(3),
    );
    expect(r.criar).toEqual([{ position: 2, publishOn: "2026-12-16" }]);
  });

  it("mudar os dias reajusta a publicação das vagas, menos as remarcadas e as publicadas", () => {
    const r = reconciliarSemana(
      [
        vaga({ id: "a", position: 1 }),
        vaga({ id: "b", position: 2, rescheduled: true }),
      ],
      plano(2, [3, 5]),
    );
    expect(r.atualizar.map((u) => [u.id, u.publishOn])).toEqual([["a", "2026-12-16"]]);
    const r2 = reconciliarSemana([vaga({ id: "p", position: 1, pieceState: "published" })], plano(1, [5]));
    expect(r2.atualizar).toEqual([]);
  });
});

describe("alerta de mudança perto da entrega", () => {
  it("menos de 5 dias", () => {
    expect(mudancaPertoDaEntrega("2026-12-10T12:00:00Z", "2026-12-14T15:00:00Z", PARAMS)).toBe(true);
    expect(mudancaPertoDaEntrega("2026-12-08T12:00:00Z", "2026-12-14T15:00:00Z", PARAMS)).toBe(false);
    expect(mudancaPertoDaEntrega("2026-12-15T12:00:00Z", "2026-12-14T15:00:00Z", PARAMS)).toBe(false);
  });
});
