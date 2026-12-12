"use server";

import type { Enum } from "@haion/db";
import { revalidatePath } from "next/cache";
import { dbDoDono } from "@/lib/acesso";
import { checar, obrigatorio, texto, voltar } from "@/lib/form";
import { msgErro } from "@/lib/formato";

// Pauta manual e reserva de temas (seção 7), material do cliente (seção 10) e fontes da vaga (seção 9).

type Produto = Enum<"product_kind">;
const ORIGENS_MANUAIS = ["owner", "client_request"] as const;

function produtoDoForm(fd: FormData): Produto | null {
  const p = texto(fd, "produto");
  return p === "duo" || p === "editorial" ? p : null;
}

function revalidar() {
  revalidatePath("/", "layout");
}

/** Tema novo na fila do cliente; se vier uma vaga escolhida, já vai para ela. */
export async function adicionarTemaAction(destino: string, clientId: string, fd: FormData) {
  let ok = "Tema na fila";
  try {
    const db = await dbDoDono();
    const origem = texto(fd, "origem");
    const { data, error } = await db
      .from("topic_bank")
      .insert({
        client_id: clientId,
        origin: ORIGENS_MANUAIS.includes(origem as (typeof ORIGENS_MANUAIS)[number]) ? (origem as "owner") : "owner",
        product: produtoDoForm(fd),
        title: obrigatorio(fd, "titulo", "Tema"),
        angle: texto(fd, "angulo"),
        notes: texto(fd, "notas"),
      })
      .select("id")
      .single();
    checar("Tema", error);
    const peca = texto(fd, "peca");
    if (peca && data) {
      const r = await db.rpc("assign_topic", { p_piece_id: peca, p_topic_id: data.id });
      checar("Usar na vaga", r.error);
      ok = "Tema criado e colocado na vaga";
    }
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok });
}

/** "Usar na vaga": pela lista de temas (escolhe a vaga) ou pelo cartão da vaga (escolhe o tema). */
export async function usarNaVagaAction(destino: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    const { error } = await db.rpc("assign_topic", {
      p_piece_id: obrigatorio(fd, "peca", "Vaga"),
      p_topic_id: obrigatorio(fd, "tema", "Tema"),
    });
    checar("Usar na vaga", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: "Tema na vaga" });
}

export async function tirarTemaAction(destino: string, pieceId: string) {
  try {
    const db = await dbDoDono();
    const { error } = await db.rpc("release_piece_topic", { p_piece_id: pieceId });
    checar("Tirar tema", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: "O tema voltou para o topo da fila" });
}

export async function descartarTemaAction(destino: string, topicId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    const { error } = await db
      .from("topic_bank")
      .update({ status: "discarded", discarded_reason: texto(fd, "motivo") })
      .eq("id", topicId)
      .in("status", ["available", "pending_approval"]);
    checar("Descartar", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: "Tema descartado" });
}

/** Arrastar para reordenar: chamado pela lista no navegador. */
export async function reordenarTemas(clientId: string, ids: string[]): Promise<{ erro?: string }> {
  try {
    const db = await dbDoDono();
    const { error } = await db.rpc("reorder_topics", { p_client_id: clientId, p_topic_ids: ids });
    checar("Reordenar", error);
  } catch (e) {
    return { erro: msgErro(e) };
  }
  revalidar();
  return {};
}

// --- material do cliente -----------------------------------------------------------

export async function adicionarMaterialAction(destino: string, clientId: string, fd: FormData) {
  let ok = "Material guardado";
  try {
    const db = await dbDoDono();
    const tipo = texto(fd, "tipo");
    const kind: Enum<"material_kind"> =
      tipo === "audio" || tipo === "transcript" || tipo === "free_topic" ? tipo : "text";
    const corpo = texto(fd, "corpo");
    if (kind !== "audio" && !corpo) throw new Error("Cole o texto, a transcrição ou o tema");
    const aguardando = kind === "audio" && !corpo;
    const { data, error } = await db
      .from("client_materials")
      .insert({
        client_id: clientId,
        product: produtoDoForm(fd),
        kind,
        title: texto(fd, "titulo"),
        body: corpo,
        status: aguardando ? "awaiting_transcription" : "new",
        received_on: texto(fd, "recebido") ?? undefined,
      })
      .select("id, kind, body, title")
      .single();
    checar("Material", error);
    // Tema livre já vira tema na fila.
    if (data && kind === "free_topic") {
      const r = await db.from("topic_bank").insert({
        client_id: clientId,
        origin: "client_material",
        product: produtoDoForm(fd),
        title: (data.title ?? data.body ?? "").slice(0, 300),
        notes: data.title ? data.body : null,
        material_id: data.id,
      });
      checar("Tema do material", r.error);
      await db.from("client_materials").update({ status: "processed", processed_at: new Date().toISOString() }).eq("id", data.id);
      ok = "Tema livre guardado e posto na fila";
    } else if (aguardando) {
      ok = "Áudio registrado. A transcrição automática entra com a ElevenLabs (etapa 4); até lá, cole a transcrição no material.";
    }
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok });
}

/** Colar a transcrição de um áudio. */
export async function transcreverMaterialAction(destino: string, materialId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    const { error } = await db
      .from("client_materials")
      .update({ body: obrigatorio(fd, "corpo", "Transcrição"), status: "new" })
      .eq("id", materialId);
    checar("Transcrição", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: "Transcrição guardada" });
}

/** Quebrar o material em temas: um por linha. */
export async function temasDoMaterialAction(destino: string, materialId: string, fd: FormData) {
  let n = 0;
  try {
    const db = await dbDoDono();
    const { data: m, error } = await db.from("client_materials").select("id, client_id, product").eq("id", materialId).single();
    checar("Material", error);
    const titulos = (texto(fd, "temas") ?? "")
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length >= 3);
    if (titulos.length === 0) throw new Error("Escreva pelo menos um tema (um por linha)");
    const r = await db.from("topic_bank").insert(
      titulos.map((t) => ({ client_id: m!.client_id, origin: "client_material" as const, product: m!.product, title: t.slice(0, 300), material_id: m!.id })),
    );
    checar("Temas", r.error);
    await db.from("client_materials").update({ status: "processed", processed_at: new Date().toISOString() }).eq("id", materialId);
    n = titulos.length;
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: `${n} tema(s) do material na fila` });
}

// --- reserva da profissão ---------------------------------------------------------------

/** Temas perenes da profissão digitados pelo Rubens: já entram aprovados. */
export async function adicionarReservaAction(destino: string, nodeId: string, fd: FormData) {
  let n = 0;
  try {
    const db = await dbDoDono();
    const titulos = (texto(fd, "temas") ?? "")
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length >= 3);
    if (titulos.length === 0) throw new Error("Escreva pelo menos um tema (um por linha)");
    const r = await db
      .from("topic_bank")
      .insert(titulos.map((t) => ({ niche_node_id: nodeId, origin: "niche_reserve" as const, status: "available" as const, title: t.slice(0, 300) })));
    if (r.error?.code === "23505") throw new Error("Algum desses temas já está na reserva desta profissão");
    checar("Reserva", r.error);
    n = titulos.length;
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: `${n} tema(s) na reserva` });
}

export async function aprovarReservaAction(destino: string, topicId: string) {
  try {
    const db = await dbDoDono();
    const { error } = await db.from("topic_bank").update({ status: "available" }).eq("id", topicId).eq("status", "pending_approval");
    checar("Aprovar", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: "Tema aprovado na reserva" });
}

// --- fontes da vaga -------------------------------------------------------------------------

export async function adicionarFonteAction(destino: string, pieceId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    const url = texto(fd, "url");
    if (url && !/^https?:\/\//i.test(url)) throw new Error("O link precisa começar com http:// ou https://");
    const { error } = await db.from("piece_sources").insert({
      piece_id: pieceId,
      url,
      title: texto(fd, "titulo"),
      excerpt: texto(fd, "trecho"),
    });
    if (error?.code === "23514") throw new Error("Cole um link ou um trecho da fonte");
    checar("Fonte", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: "Fonte anexada à vaga" });
}

export async function removerFonteAction(destino: string, sourceId: string) {
  try {
    const db = await dbDoDono();
    const { error } = await db.from("piece_sources").delete().eq("id", sourceId);
    checar("Remover fonte", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidar();
  voltar(destino, { ok: "Fonte removida" });
}

// --- operação -----------------------------------------------------------------------------------

/** Mesmo trabalho da pauta automática do Trigger.dev, rodado na hora. */
export async function rodarPautaAction() {
  let ok = "";
  try {
    const db = await dbDoDono();
    const { data, error } = await db.rpc("run_topic_autofill", {});
    checar("Pauta", error);
    const r = data as Record<string, number>;
    ok = `Pauta feita: ${r.from_queue ?? 0} tema(s) da fila, ${r.from_reserve ?? 0} da reserva, ${r.missing ?? 0} vaga(s) sem tema, ${r.shortage ?? 0} aviso(s) de falta.`;
  } catch (e) {
    voltar("/operacao", { erro: msgErro(e) });
  }
  revalidar();
  voltar("/operacao", { ok });
}
