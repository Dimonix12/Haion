import { MATERIAL_KIND_LABEL, MATERIAL_STATUS_LABEL, PRODUCT_LABEL, TOPIC_ORIGIN_LABEL, type Database, type Row } from "@haion/db";
import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import {
  adicionarMaterialAction,
  adicionarTemaAction,
  descartarTemaAction,
  temasDoMaterialAction,
  transcreverMaterialAction,
  usarNaVagaAction,
} from "@/app/(painel)/pauta/actions";
import { ListaTemas } from "@/components/lista-temas";
import { Botao, Cartao, Etiqueta, Rotulo } from "@/components/ui";
import { dia, quando } from "@/lib/formato";

type Db = SupabaseClient<Database>;
type Produto = Database["public"]["Enums"]["product_kind"];
export type Tema = Pick<Row<"topic_bank">, "id" | "title" | "angle" | "origin" | "product" | "notes" | "source_topic_id">;
export interface VagaSemTema {
  pieceId: string;
  rotulo: string;
}

/** Fila de temas do cliente para o produto (os sem produto servem aos dois). */
export async function temasDaFila(db: Db, clientId: string, produto: Produto): Promise<Tema[]> {
  const { data } = await db
    .from("topic_bank")
    .select("id, title, angle, origin, product, notes, source_topic_id")
    .eq("client_id", clientId)
    .eq("status", "available")
    .or(`product.is.null,product.eq.${produto}`)
    .order("queue_position")
    .order("created_at");
  return data ?? [];
}

/** Quantos temas aprovados a reserva tem para o nicho do cliente (o nó dele e os de cima). */
export async function tamanhoDaReserva(db: Db, nodeId: string | null): Promise<{ total: number; profissao: { id: string; name: string } | null }> {
  if (!nodeId) return { total: 0, profissao: null };
  const ids: string[] = [];
  let profissao: { id: string; name: string } | null = null;
  let id: string | null = nodeId;
  for (let i = 0; i < 6 && id; i++) {
    const { data }: { data: { id: string; name: string; level: string; parent_id: string | null } | null } = await db
      .from("niche_nodes")
      .select("id, name, level, parent_id")
      .eq("id", id)
      .maybeSingle();
    if (!data) break;
    ids.push(data.id);
    if (data.level === "profession") profissao = { id: data.id, name: data.name };
    id = data.parent_id;
  }
  if (ids.length === 0) return { total: 0, profissao };
  const { count } = await db
    .from("topic_bank")
    .select("id", { count: "exact", head: true })
    .is("client_id", null)
    .in("niche_node_id", ids)
    .eq("status", "available");
  return { total: count ?? 0, profissao };
}

export function TemasEngatilhados({
  clientId,
  produto,
  temas,
  vagas,
  reserva,
  aqui,
}: {
  clientId: string;
  produto: Produto;
  temas: Tema[];
  vagas: VagaSemTema[];
  reserva: { total: number; profissao: { id: string; name: string } | null };
  aqui: string;
}) {
  return (
    <Cartao>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-titulo text-sm font-bold">Temas engatilhados</h3>
        <span className="text-xs text-apoio">{temas.length} na fila</span>
      </div>
      <p className="mt-1 text-xs text-apoio">
        No prazo do tema, a pauta usa a fila de cima para baixo e, se faltar, a reserva da profissão. Arraste para reordenar.
      </p>
      <div className="mt-3">
        {temas.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-linha p-3 text-xs text-apoio">Fila vazia. Acrescente temas abaixo.</p>
        ) : (
          <ListaTemas
            clientId={clientId}
            itens={temas.map((t) => ({
              id: t.id,
              titulo: t.title,
              detalhe: [TOPIC_ORIGIN_LABEL[t.origin], t.product ? `só ${PRODUCT_LABEL[t.product]}` : null, t.angle ? `ângulo: ${t.angle}` : null]
                .filter(Boolean)
                .join(" · "),
              acoes: (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {vagas.length > 0 ? (
                    <form action={usarNaVagaAction.bind(null, aqui)} className="flex items-center gap-1">
                      <input type="hidden" name="tema" value={t.id} />
                      <select name="peca" className="campo h-8 py-0 text-xs" aria-label="Vaga" defaultValue={vagas[0]!.pieceId}>
                        {vagas.map((v) => (
                          <option key={v.pieceId} value={v.pieceId}>
                            {v.rotulo}
                          </option>
                        ))}
                      </select>
                      <button className="whitespace-nowrap rounded-full bg-ciano px-3 py-1 font-semibold">Usar na vaga</button>
                    </form>
                  ) : null}
                  <details>
                    <summary className="cursor-pointer text-apoio">Descartar</summary>
                    <form action={descartarTemaAction.bind(null, aqui, t.id)} className="mt-1 flex gap-1">
                      <input name="motivo" className="campo h-8 py-0 text-xs" placeholder="Motivo (opcional)" />
                      <button className="rounded-full border border-erro/40 px-3 text-erro">Descartar</button>
                    </form>
                  </details>
                </div>
              ),
            }))}
          />
        )}
      </div>

      <details className="mt-4">
        <summary className="cursor-pointer font-titulo text-sm font-semibold">+ Tema</summary>
        <form action={adicionarTemaAction.bind(null, aqui, clientId)} className="mt-3 flex flex-col gap-3">
          <Rotulo texto="Tema">
            <input className="campo" name="titulo" required minLength={3} maxLength={300} />
          </Rotulo>
          <Rotulo texto="Ângulo (opcional)">
            <input className="campo" name="angulo" />
          </Rotulo>
          <div className="grid grid-cols-2 gap-3">
            <Rotulo texto="De onde veio">
              <select className="campo" name="origem" defaultValue="owner">
                <option value="owner">Fixado por mim</option>
                <option value="client_request">Pedido do cliente</option>
              </select>
            </Rotulo>
            <Rotulo texto="Produto">
              <select className="campo" name="produto" defaultValue={produto}>
                <option value={produto}>Só {PRODUCT_LABEL[produto]}</option>
                <option value="">Qualquer</option>
              </select>
            </Rotulo>
          </div>
          {vagas.length > 0 ? (
            <Rotulo texto="Colocar já numa vaga (opcional)">
              <select className="campo" name="peca" defaultValue="">
                <option value="">Não, deixar na fila</option>
                {vagas.map((v) => (
                  <option key={v.pieceId} value={v.pieceId}>
                    {v.rotulo}
                  </option>
                ))}
              </select>
            </Rotulo>
          ) : null}
          <Botao type="submit" variante="contorno">
            Pôr na fila
          </Botao>
        </form>
      </details>

      <p className="mt-4 border-t border-linha pt-3 text-xs text-apoio">
        Reserva {reserva.profissao ? `de ${reserva.profissao.name}` : "da profissão"}: {reserva.total} tema(s) aprovado(s).{" "}
        <Link href="/temas" className="underline">
          Ver reserva
        </Link>
      </p>
    </Cartao>
  );
}

/** Cartão da vaga: escolher tema da fila ou tirar o tema. */
export function EscolherTema({ pieceId, temaAtual, temas, aqui }: { pieceId: string; temaAtual: string | null; temas: Tema[]; aqui: string }) {
  return (
    <div className="flex flex-col gap-2">
      {temas.length > 0 ? (
        <form action={usarNaVagaAction.bind(null, aqui)} className="flex flex-col gap-2">
          <input type="hidden" name="peca" value={pieceId} />
          <select name="tema" className="campo" aria-label="Tema da fila" defaultValue={temas[0]!.id}>
            {temas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <Botao variante="contorno" type="submit">
            {temaAtual ? "Trocar tema" : "Usar este tema"}
          </Botao>
        </form>
      ) : (
        <p className="text-apoio">A fila de temas está vazia.</p>
      )}
    </div>
  );
}

export async function MaterialDoCliente({ db, clientId, produto, aqui }: { db: Db; clientId: string; produto: Produto; aqui: string }) {
  const { data: materiais } = await db
    .from("client_materials")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false })
    .limit(8);
  return (
    <Cartao>
      <h3 className="font-titulo text-sm font-bold">Material do cliente</h3>
      <p className="mt-1 text-xs text-apoio">Áudio, texto, transcrição ou tema livre. Cada material vira temas na fila, com a origem marcada.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {(materiais ?? []).map((m) => (
          <li key={m.id} className="rounded-2xl border border-linha p-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <Etiqueta tom={m.status === "processed" ? "ok" : m.status === "awaiting_transcription" ? "esperando" : "neutro"}>
                {MATERIAL_KIND_LABEL[m.kind]} · {MATERIAL_STATUS_LABEL[m.status]}
              </Etiqueta>
              <span className="text-apoio">{dia(m.received_on)}</span>
            </div>
            {m.title ? <div className="mt-1 font-semibold">{m.title}</div> : null}
            {m.body ? <p className="mt-1 line-clamp-3 whitespace-pre-line text-apoio">{m.body}</p> : null}
            {m.status === "awaiting_transcription" ? (
              <details className="mt-2">
                <summary className="cursor-pointer font-semibold text-apoio">Colar a transcrição</summary>
                <form action={transcreverMaterialAction.bind(null, aqui, m.id)} className="mt-2 flex flex-col gap-2">
                  <textarea className="campo min-h-24" name="corpo" required />
                  <Botao variante="contorno" type="submit">
                    Guardar
                  </Botao>
                </form>
              </details>
            ) : m.status === "new" ? (
              <details className="mt-2">
                <summary className="cursor-pointer font-semibold text-apoio">Virar temas</summary>
                <form action={temasDoMaterialAction.bind(null, aqui, m.id)} className="mt-2 flex flex-col gap-2">
                  <textarea className="campo min-h-24" name="temas" placeholder="Um tema por linha" required />
                  <Botao variante="contorno" type="submit">
                    Pôr na fila
                  </Botao>
                </form>
              </details>
            ) : (
              <div className="mt-1 text-apoio">Processado {m.processed_at ? quando(m.processed_at) : ""}</div>
            )}
          </li>
        ))}
      </ul>
      <details className="mt-3">
        <summary className="cursor-pointer font-titulo text-sm font-semibold">+ Material</summary>
        <form action={adicionarMaterialAction.bind(null, aqui, clientId)} className="mt-3 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Rotulo texto="Tipo">
              <select className="campo" name="tipo" defaultValue="text">
                <option value="text">Texto</option>
                <option value="transcript">Transcrição</option>
                <option value="audio">Áudio (sem transcrição ainda)</option>
                <option value="free_topic">Tema livre</option>
              </select>
            </Rotulo>
            <Rotulo texto="Recebido em">
              <input className="campo" type="date" name="recebido" />
            </Rotulo>
          </div>
          <Rotulo texto="Título (opcional)">
            <input className="campo" name="titulo" />
          </Rotulo>
          <Rotulo texto="Conteúdo" ajuda="Para áudio, deixe vazio até ter a transcrição">
            <textarea className="campo min-h-28" name="corpo" />
          </Rotulo>
          <input type="hidden" name="produto" value={produto} />
          <Botao type="submit" variante="contorno">
            Guardar material
          </Botao>
        </form>
      </details>
    </Cartao>
  );
}
