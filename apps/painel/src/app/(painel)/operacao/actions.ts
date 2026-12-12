"use server";

import { sincronizarTodos } from "@haion/agenda";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbDoDono } from "@/lib/acesso";
import { msgErro } from "@/lib/formato";

function voltar(msg: { ok?: string; erro?: string }): never {
  redirect(`/operacao?${msg.erro ? `erro=${encodeURIComponent(msg.erro)}` : `ok=${encodeURIComponent(msg.ok ?? "")}`}`);
}

/** Mesmo trabalho da varredura de 15 minutos do Trigger.dev, rodado na hora. */
export async function rodarVarredura() {
  let ok = "";
  try {
    const db = await dbDoDono();
    const { data, error } = await db.rpc("run_deadline_sweep", {});
    if (error) throw new Error(error.message);
    const r = data as Record<string, number>;
    ok = `Varredura feita: ${r.script_deadline_near ?? 0} roteiro(s) com prazo chegando, ${r.script_deadline_passed ?? 0} vencido(s), ${r.piece_pending ?? 0} pendente(s), ${r.resolved ?? 0} alerta(s) fechado(s).`;
  } catch (e) {
    voltar({ erro: msgErro(e) });
  }
  revalidatePath("/", "layout");
  voltar({ ok });
}

/** Mesmo trabalho da criação diária de vagas do Trigger.dev, rodado na hora. */
export async function criarVagasAgora() {
  let ok = "";
  try {
    const db = await dbDoDono();
    const r = await sincronizarTodos(db);
    let criadas = 0;
    let erros = 0;
    for (const x of r) {
      if ("erro" in x) erros++;
      else criadas += x.semanas.reduce((s, w) => s + w.criadas, 0);
    }
    ok = `Cadência conferida em ${r.length} produto(s): ${criadas} vaga(s) criada(s)${erros ? `, ${erros} com erro` : ""}.`;
  } catch (e) {
    voltar({ erro: msgErro(e) });
  }
  revalidatePath("/", "layout");
  voltar({ ok });
}
