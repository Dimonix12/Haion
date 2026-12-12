import { DateTime } from "luxon";

/** Data ISO (AAAA-MM-DD) da segunda-feira da semana de `instante`, no fuso dado. */
export function weekStartOf(instante: DateTime | Date | string, tz: string): string {
  const dt = toZone(instante, tz).startOf("day");
  return dt.minus({ days: dt.weekday - 1 }).toISODate()!;
}

export function toZone(instante: DateTime | Date | string, tz: string): DateTime {
  const base =
    instante instanceof DateTime
      ? instante
      : instante instanceof Date
        ? DateTime.fromJSDate(instante)
        : DateTime.fromISO(instante, { setZone: true });
  const dt = base.setZone(tz);
  if (!dt.isValid) throw new Error(`Data ou fuso inválido: ${String(instante)} em ${tz}`);
  return dt;
}

/** "09:00" ou "09:00:00" -> { hour, minute } */
export function parseHora(hora: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(hora.trim());
  if (!m) throw new Error(`Hora inválida: ${hora}`);
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) throw new Error(`Hora inválida: ${hora}`);
  return { hour, minute };
}

/** Dia `weekday` (1 = segunda ... 7 = domingo) da semana que começa em `weekStart`, na hora dada, no fuso. */
export function noDiaDaSemana(weekStart: string, weekday: number, hora: string, tz: string): DateTime {
  const { hour, minute } = parseHora(hora);
  const dt = DateTime.fromISO(weekStart, { zone: tz })
    .plus({ days: weekday - 1 })
    .set({ hour, minute, second: 0, millisecond: 0 });
  if (!dt.isValid) throw new Error(`Data inválida: ${weekStart} em ${tz}`);
  return dt;
}

export function addDiasISO(dataISO: string, dias: number): string {
  return DateTime.fromISO(dataISO, { zone: "UTC" }).plus({ days: dias }).toISODate()!;
}

export function isoUTC(dt: DateTime): string {
  return dt.toUTC().toISO({ suppressMilliseconds: true })!;
}
