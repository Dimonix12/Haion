"use server";

import {
  criarVagaAvulsa,
  editarSemana,
  pularVaga,
  remarcarVaga,
  sincronizarCliente,
  sincronizarProduto,
  travarSemana,
} from "@haion/agenda";
import type { Database, Enum } from "@haion/db";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbDoDono } from "@/lib/acesso";
import { msgErro } from "@/lib/formato";

type Db = SupabaseClient<Database>;
type Produto = Enum<"product_kind">;
const PRODUTOS: Produto[] = ["duo", "editorial"];
const REDES = ["instagram", "tiktok", "linkedin"] as const;

// --- utilitários de formulário -------------------------------------------------

function texto(fd: FormData, nome: string): string | null {
  const v = fd.get(nome);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function obrigatorio(fd: FormData, nome: string, rotulo: string): string {
  const v = texto(fd, nome);
  if (!v) throw new Error(`${rotulo} é obrigatório`);
  return v;
}

function inteiro(fd: FormData, nome: string, padrao: number, min = 0, max = 14): number {
  const v = texto(fd, nome);
  if (v === null) return padrao;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`Valor inválido em ${nome}: use um número de ${min} a ${max}`);
  return n;
}

function lista(fd: FormData, nome: string): string[] {
  return (texto(fd, nome) ?? "")
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function dias(fd: FormData, nome: string): number[] {
  return fd
    .getAll(nome)
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7)
    .sort((a, b) => a - b);
}

function voltar(destino: string, msg: { ok?: string; erro?: string }): never {
  const url = new URL(destino, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("erro");
  if (msg.ok) url.searchParams.set("ok", msg.ok);
  if (msg.erro) url.searchParams.set("erro", msg.erro);
  redirect(url.pathname + url.search);
}

function checar(contexto: string, error: { message: string } | null) {
  if (error) throw new Error(`${contexto}: ${error.message}`);
}

// --- regras ----------------------------------------------------------------------

function regraDoForm(fd: FormData, p: string) {
  return {
    pieces_per_week: inteiro(fd, `${p}_qtd`, 2),
    publish_weekdays: dias(fd, `${p}_dias`).length ? dias(fd, `${p}_dias`) : null,
    scripts_due_weekday: inteiro(fd, `${p}_roteiros_dia`, 4, 1, 7),
    scripts_due_time: texto(fd, `${p}_roteiros_hora`) ?? "09:00",
    delivery_weekday: inteiro(fd, `${p}_entrega_dia`, 1, 1, 7),
    delivery_time: texto(fd, `${p}_entrega_hora`) ?? "12:00",
  };
}

function redesEditorial(fd: FormData): Enum<"channel_platform">[] {
  return fd.getAll("editorial_redes").filter((v): v is "linkedin" | "instagram" => v === "linkedin" || v === "instagram");
}

async function nichoDoForm(db: Db, fd: FormData) {
  const area = obrigatorio(fd, "area_id", "Área");
  const profissao = obrigatorio(fd, "profissao", "Profissão");
  const especialidade = texto(fd, "especialidade") ?? "geral";
  const { data, error } = await db.rpc("ensure_niche_path", {
    p_area_id: area,
    p_profession: profissao,
    p_specialty: especialidade,
  });
  checar("Nicho", error);
  return { niche_node_id: data as string, profession: profissao, specialty: especialidade };
}

function basicosDoForm(fd: FormData) {
  const uf = texto(fd, "estado");
  return {
    name: obrigatorio(fd, "nome", "Nome"),
    display_name: obrigatorio(fd, "nome_exibicao", "Nome de exibição"),
    whatsapp: texto(fd, "whatsapp"),
    email: texto(fd, "email"),
    city: texto(fd, "cidade"),
    state: uf ? uf.toUpperCase() : null,
    plan: texto(fd, "plano"),
    start_date: texto(fd, "inicio") ?? undefined,
    contract_end_date: texto(fd, "fim_contrato"),
    timezone: texto(fd, "fuso") ?? "America/Sao_Paulo",
  };
}

function fichaDoForm(fd: FormData) {
  return {
    audience: texto(fd, "publico"),
    words_used: lista(fd, "palavras_usa"),
    words_avoided: lista(fd, "palavras_evita"),
    council: texto(fd, "conselho"),
    council_rules: texto(fd, "regras_conselho"),
    admired_competitors: lista(fd, "concorrentes"),
    accepts_news: fd.get("aceita_noticias") === "on",
    voice_notes: texto(fd, "como_fala"),
    forbidden_topics: lista(fd, "temas_proibidos"),
    default_cta: texto(fd, "cta"),
    brand_colors: lista(fd, "cores").map((c) => (c.startsWith("#") ? c : `#${c}`).toUpperCase()),
    brand_fonts: lista(fd, "fontes"),
    has_logo: fd.get("tem_logo") === "on",
    logo_in_video: fd.get("logo_no_video") === "on",
  };
}

async function salvarRedes(db: Db, clientId: string, fd: FormData) {
  for (const rede of REDES) {
    const handle = texto(fd, `rede_${rede}`);
    const meta = rede === "instagram" && fd.get("meta_conectada") === "on";
    if (handle) {
      const { error } = await db
        .from("client_channels")
        .upsert({ client_id: clientId, platform: rede, handle, meta_connected: meta }, { onConflict: "client_id,platform" });
      if (error?.code === "23505") throw new Error(`O @${handle} do ${rede} já é de outro cliente`);
      checar(`Rede ${rede}`, error);
    } else {
      const { error } = await db.from("client_channels").delete().eq("client_id", clientId).eq("platform", rede);
      checar(`Rede ${rede}`, error);
    }
  }
}

async function criarProduto(db: Db, clientId: string, produto: Produto, fd: FormData) {
  const { data, error } = await db
    .from("client_products")
    .insert({
      client_id: clientId,
      product: produto,
      script_adjust_rounds: inteiro(fd, `${produto}_rodadas_roteiro`, 1, 0, 10),
      final_adjust_rounds: inteiro(fd, `${produto}_rodadas_final`, 1, 0, 10),
      editorial_networks: produto === "editorial" ? redesEditorial(fd) : [],
      direction_summary: produto === "editorial" ? texto(fd, "editorial_direcao") : null,
    })
    .select("id")
    .single();
  checar(`Produto ${produto}`, error);
  const { error: e2 } = await db
    .from("cadence_rules")
    .insert({ client_product_id: data!.id, client_id: clientId, ...regraDoForm(fd, produto) });
  checar(`Cadência ${produto}`, e2);
  return data!.id;
}

// --- ações -----------------------------------------------------------------------

export async function criarCliente(fd: FormData) {
  let id: string | null = null;
  let erro: string | null = null;
  try {
    const db = await dbDoDono();
    const produtos = PRODUTOS.filter((p) => fd.get(`produto_${p}`) === "on");
    if (produtos.length === 0) throw new Error("Marque pelo menos um produto (Duo e/ou Editorial)");
    if (produtos.includes("editorial") && redesEditorial(fd).length === 0) {
      throw new Error("No Editorial, marque pelo menos uma rede (LinkedIn e/ou Instagram)");
    }
    const nicho = await nichoDoForm(db, fd);
    const { data, error } = await db
      .from("clients")
      .insert({ ...basicosDoForm(fd), ...nicho })
      .select("id")
      .single();
    checar("Cliente", error);
    id = data!.id;
    const { error: e1 } = await db.from("client_profiles").insert({ client_id: id, ...fichaDoForm(fd) });
    checar("Ficha", e1);
    await salvarRedes(db, id, fd);
    for (const p of produtos) await criarProduto(db, id, p, fd);
    await sincronizarCliente(db, id);
  } catch (e) {
    erro = msgErro(e);
  }
  if (erro && !id) voltar("/clientes/novo", { erro });
  revalidatePath("/clientes");
  voltar(`/clientes/${id}`, erro ? { erro: `Cliente criado, mas: ${erro}` } : { ok: "Cliente cadastrado. As vagas das próximas semanas já estão no calendário." });
}

export async function salvarCadastro(clientId: string, fd: FormData) {
  const destino = `/clientes/${clientId}?aba=cadastro`;
  try {
    const db = await dbDoDono();
    const nicho = await nichoDoForm(db, fd);
    const { error } = await db.from("clients").update({ ...basicosDoForm(fd), ...nicho }).eq("id", clientId);
    checar("Cliente", error);
    const { error: e1 } = await db.from("client_profiles").upsert({ client_id: clientId, ...fichaDoForm(fd) });
    checar("Ficha", e1);
    await salvarRedes(db, clientId, fd);
    // Fuso, início ou fim de contrato podem mudar os prazos.
    await sincronizarCliente(db, clientId);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath(`/clientes/${clientId}`);
  voltar(destino, { ok: "Cadastro salvo" });
}

export async function mudarStatusCliente(clientId: string, fd: FormData) {
  const status = String(fd.get("status")) as Enum<"client_status">;
  const destino = `/clientes/${clientId}?aba=cadastro`;
  try {
    if (!["onboarding", "active", "paused", "cancelled"].includes(status)) throw new Error("Status inválido");
    if (status === "cancelled" && texto(fd, "confirmar") !== "CANCELAR") {
      throw new Error('Para cancelar, digite CANCELAR na confirmação');
    }
    const db = await dbDoDono();
    const { error } = await db.from("clients").update({ status }).eq("id", clientId);
    checar("Status", error);
    if (status === "active" || status === "onboarding") await sincronizarCliente(db, clientId);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath(`/clientes/${clientId}`);
  voltar(destino, { ok: "Status do cliente atualizado" });
}

export async function adicionarProduto(clientId: string, fd: FormData) {
  const produto = String(fd.get("produto")) as Produto;
  try {
    if (!PRODUTOS.includes(produto)) throw new Error("Produto inválido");
    const db = await dbDoDono();
    await criarProduto(db, clientId, produto, fd);
    await sincronizarCliente(db, clientId);
  } catch (e) {
    voltar(`/clientes/${clientId}?aba=cadastro`, { erro: msgErro(e) });
  }
  revalidatePath(`/clientes/${clientId}`);
  voltar(`/clientes/${clientId}?aba=${produto}`, { ok: "Produto adicionado com a cadência" });
}

export async function salvarProduto(clientId: string, productId: string, produto: Produto, fd: FormData) {
  const destino = `/clientes/${clientId}?aba=${produto}`;
  let resumo = "";
  try {
    const db = await dbDoDono();
    const status = String(fd.get("status_produto") ?? "onboarding") as Enum<"product_status">;
    const teto = texto(fd, "teto");
    const { error } = await db
      .from("client_products")
      .update({
        status,
        script_adjust_rounds: inteiro(fd, `${produto}_rodadas_roteiro`, 1, 0, 10),
        final_adjust_rounds: inteiro(fd, `${produto}_rodadas_final`, 1, 0, 10),
        monthly_cost_cap_brl: teto === null ? null : Number(teto.replace(",", ".")),
        editorial_networks: produto === "editorial" ? redesEditorial(fd) : [],
        direction_summary: produto === "editorial" ? texto(fd, "editorial_direcao") : null,
      })
      .eq("id", productId);
    checar("Produto", error);
    const { error: e2 } = await db
      .from("cadence_rules")
      .upsert({ client_product_id: productId, client_id: clientId, ...regraDoForm(fd, produto) });
    checar("Cadência", e2);
    const r = await sincronizarProduto(db, productId);
    const criadas = r.semanas.reduce((s, x) => s + x.criadas, 0);
    const canceladas = r.semanas.reduce((s, x) => s + x.canceladas, 0);
    const mantidas = r.semanas.reduce((s, x) => s + x.mantidasComecadas, 0);
    resumo = r.pulado
      ? `Salvo. Vagas não mexidas: ${r.pulado}.`
      : `Cadência salva: ${criadas} vaga(s) criada(s), ${canceladas} cancelada(s)${mantidas ? `, ${mantidas} começada(s) mantida(s)` : ""}. Semanas travadas não mudaram.`;
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath(`/clientes/${clientId}`);
  voltar(destino, { ok: resumo });
}

export async function editarSemanaAction(destino: string, cycleId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    await editarSemana(db, cycleId, { piecesPlanned: inteiro(fd, "qtd", 0), publishWeekdays: dias(fd, "dias") });
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath("/clientes", "layout");
  voltar(destino, { ok: "Semana ajustada e travada: mudanças de cadência não mexem mais nela" });
}

export async function travarSemanaAction(destino: string, cycleId: string, travar: boolean) {
  try {
    const db = await dbDoDono();
    await travarSemana(db, cycleId, travar);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath("/clientes", "layout");
  voltar(destino, { ok: travar ? "Semana travada" : "Semana destravada: segue a cadência" });
}

export async function criarAvulsaAction(destino: string, productId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    const kind = fd.get("tipo") === "manual" ? "manual" : "extra";
    await criarVagaAvulsa(db, {
      clientProductId: productId,
      kind,
      entregaLocal: obrigatorio(fd, "entrega", "Entrega"),
      publicacao: texto(fd, "publicacao"),
      titulo: texto(fd, "titulo"),
      notas: texto(fd, "notas"),
    });
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath("/clientes", "layout");
  voltar(destino, { ok: "Peça criada fora da cadência" });
}

export async function remarcarAction(destino: string, slotId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    await remarcarVaga(db, slotId, { entregaLocal: obrigatorio(fd, "entrega", "Entrega"), publicacao: texto(fd, "publicacao") });
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath("/", "layout");
  voltar(destino, { ok: "Vaga remarcada" });
}

export async function pularAction(destino: string, slotId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    await pularVaga(db, slotId, texto(fd, "motivo"));
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath("/", "layout");
  voltar(destino, { ok: "Vaga pulada" });
}

export async function ocuparManualAction(destino: string, slotId: string, fd: FormData) {
  try {
    const db = await dbDoDono();
    const { error } = await db.rpc("occupy_slot_with_manual", {
      p_slot_id: slotId,
      p_title: texto(fd, "titulo") ?? "",
    });
    checar("Peça manual", error);
  } catch (e) {
    voltar(destino, { erro: msgErro(e) });
  }
  revalidatePath("/", "layout");
  voltar(destino, { ok: "A peça manual ocupou a vaga; a automática saiu" });
}
