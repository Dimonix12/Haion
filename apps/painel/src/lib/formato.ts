import { PIECE_STATE_LABEL, SUBSTEP_LABEL, type PieceState } from "@haion/db";
import { DateTime } from "luxon";
import type { Tom } from "@/components/ui";

export function dataHora(iso: string | null | undefined, tz: string) {
  if (!iso) return "";
  return DateTime.fromISO(iso).setZone(tz).setLocale("pt-BR").toFormat("ccc dd/MM HH'h'mm").replace("h00", "h");
}

export function dia(isoDate: string | null | undefined) {
  if (!isoDate) return "";
  return DateTime.fromISO(isoDate).setLocale("pt-BR").toFormat("ccc dd/MM");
}

export function diaLongo(isoDate: string) {
  return DateTime.fromISO(isoDate).setLocale("pt-BR").toFormat("dd 'de' LLLL");
}

export function quando(iso: string) {
  return DateTime.fromISO(iso).setZone("America/Sao_Paulo").setLocale("pt-BR").toFormat("dd/MM/yy HH:mm");
}

/** Valor para <input type="datetime-local"> no fuso do cliente. */
export function paraInputLocal(iso: string, tz: string) {
  return DateTime.fromISO(iso).setZone(tz).toFormat("yyyy-MM-dd'T'HH:mm");
}

export function tomDoEstado(estado: PieceState | null | undefined): Tom {
  switch (estado) {
    case "script_generating":
    case "production_queued":
    case "production_in_progress":
      return "trabalhando";
    case "awaiting_script_approval":
    case "awaiting_final_approval":
      return "esperando";
    case "script_approved":
    case "final_approved":
    case "delivered":
    case "published":
    case "completed":
      return "ok";
    case "failed":
    case "needs_owner":
      return "erro";
    default:
      return "neutro";
  }
}

export function rotuloDoEstado(estado: PieceState | null | undefined, subetapa?: string | null) {
  if (!estado) return "Sem peça";
  const base = PIECE_STATE_LABEL[estado];
  return subetapa && estado === "production_in_progress"
    ? `${base}: ${SUBSTEP_LABEL[subetapa as keyof typeof SUBSTEP_LABEL] ?? subetapa}`
    : base;
}

export function hojeISO() {
  return DateTime.now().setZone("America/Sao_Paulo").toISODate()!;
}

export function segundaDe(isoDate: string) {
  const d = DateTime.fromISO(isoDate);
  return d.minus({ days: d.weekday - 1 }).toISODate()!;
}

export function somarSemanas(isoDate: string, n: number) {
  return DateTime.fromISO(isoDate).plus({ weeks: n }).toISODate()!;
}

export function msgErro(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
