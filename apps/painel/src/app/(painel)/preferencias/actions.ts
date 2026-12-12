"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbDoDono } from "@/lib/acesso";
import { msgErro } from "@/lib/formato";

export async function salvarPreferencia(chave: string, fd: FormData) {
  let erro: string | null = null;
  try {
    const bruto = String(fd.get("valor") ?? "").trim();
    let valor: unknown;
    try {
      valor = JSON.parse(bruto);
    } catch {
      throw new Error(`Valor de ${chave} não é válido. Número: 3. Texto: "assim". Objeto: {"a": 1}.`);
    }
    const db = await dbDoDono();
    const { data: atual, error: e0 } = await db.from("app_settings").select("value").eq("key", chave).single();
    if (e0) throw new Error(e0.message);
    const tipo = (v: unknown) => (Array.isArray(v) ? "lista" : v === null ? "nulo" : typeof v);
    if (tipo(atual.value) !== tipo(valor)) throw new Error(`${chave} precisa ser do tipo ${tipo(atual.value)}`);
    if (typeof valor === "number" && (!Number.isFinite(valor) || valor < 0)) throw new Error(`${chave} precisa ser um número positivo`);
    const { error } = await db.from("app_settings").update({ value: valor as never }).eq("key", chave);
    if (error) throw new Error(error.message);
  } catch (e) {
    erro = msgErro(e);
  }
  revalidatePath("/preferencias");
  redirect(`/preferencias?${erro ? `erro=${encodeURIComponent(erro)}` : `ok=${encodeURIComponent(`${chave} salvo`)}`}`);
}
