"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbDoDono } from "@/lib/acesso";
import { msgErro } from "@/lib/formato";

export async function resolverAlerta(destino: string, alertId: string, fd: FormData) {
  let erro: string | null = null;
  try {
    const db = await dbDoDono();
    const { error } = await db.rpc("resolve_alert", {
      p_alert_id: alertId,
      p_resolution: String(fd.get("resolucao") ?? ""),
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    erro = msgErro(e);
  }
  revalidatePath("/", "layout");
  const sep = destino.includes("?") ? "&" : "?";
  redirect(`${destino}${sep}${erro ? `erro=${encodeURIComponent(erro)}` : "ok=Alerta+resolvido"}`);
}
