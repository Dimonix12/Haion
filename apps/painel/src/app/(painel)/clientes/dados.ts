import type { Database } from "@haion/db";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PadraoCadencia } from "@/components/formularios";

type Db = SupabaseClient<Database>;

export async function dadosDeNicho(db: Db) {
  const { data } = await db.from("niche_nodes").select("id, name, level, parent_id").in("level", ["area", "profession"]).order("name");
  const areas = (data ?? []).filter((n) => n.level === "area");
  const profissoes = [...new Set((data ?? []).filter((n) => n.level === "profession").map((n) => n.name))];
  return { areas, profissoes, nos: data ?? [] };
}

/** Área do nó do cliente (o nó pode ser profissão ou especialidade). */
export async function areaDoNo(db: Db, nodeId: string | null): Promise<string | undefined> {
  let atual = nodeId;
  for (let i = 0; i < 4 && atual; i++) {
    const { data } = await db.from("niche_nodes").select("id, level, parent_id").eq("id", atual).maybeSingle();
    if (!data) return undefined;
    if (data.level === "area") return data.id;
    atual = data.parent_id;
  }
  return undefined;
}

export async function padroesDeCadencia(db: Db): Promise<Record<"duo" | "editorial", PadraoCadencia>> {
  const { data } = await db.from("app_settings").select("key, value").in("key", ["cadence.default_duo", "cadence.default_editorial"]);
  const base: PadraoCadencia = { pieces_per_week: 2, scripts_due_weekday: 4, scripts_due_time: "09:00", delivery_weekday: 1, delivery_time: "12:00" };
  const de = (k: string) => ({ ...base, ...((data?.find((d) => d.key === k)?.value as Partial<PadraoCadencia>) ?? {}) });
  return { duo: de("cadence.default_duo"), editorial: de("cadence.default_editorial") };
}
