import { PRODUCT_LABEL, TOPIC_ORIGIN_LABEL } from "@haion/db";
import { ChevronLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adicionarFonteAction, removerFonteAction, tirarTemaAction } from "../../pauta/actions";
import { EscolherTema, temasDaFila } from "@/components/pauta";
import { Aviso, Botao, Cartao, Etiqueta, Rotulo, Titulo, Vazio } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { dataHora, dia, quando, rotuloDoEstado, tomDoEstado } from "@/lib/formato";

const TEMA_MUDA = ["planned", "topic_ready", "awaiting_script_approval", "needs_owner"];

function mudancas(changes: unknown): string {
  if (!changes || typeof changes !== "object") return "";
  return Object.entries(changes as Record<string, { de: unknown; para: unknown }>)
    .filter(([k]) => k !== "updated_at" && k !== "state_changed_at")
    .map(([k, v]) => `${k}: ${JSON.stringify(v?.de)} → ${JSON.stringify(v?.para)}`)
    .join(" · ");
}

export default async function Peca({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const db = await dbDoDono();
  const { data: v } = await db.from("slot_board").select("*").eq("piece_id", id).maybeSingle();
  if (!v || !v.client_id || !v.product) notFound();
  const aqui = `/pecas/${id}`;
  const tz = v.timezone ?? "America/Sao_Paulo";

  const [{ data: tema }, { data: fontes }, { data: historico }, temas] = await Promise.all([
    v.topic_id
      ? db.from("topic_bank").select("id, title, angle, notes, origin, source_topic_id").eq("id", v.topic_id).maybeSingle()
      : Promise.resolve({ data: null }),
    db.from("piece_sources").select("*").eq("piece_id", id).order("created_at"),
    db
      .from("audit_events")
      .select("id, at, action, actor_kind, entity, changes")
      .in("entity", ["content_pieces", "content_slots"])
      .in("entity_id", [id, v.slot_id!])
      .order("at", { ascending: false })
      .limit(50),
    temasDaFila(db, v.client_id, v.product),
  ]);
  const temaMuda = v.slot_status === "active" && TEMA_MUDA.includes(v.state ?? "");

  return (
    <>
      <Link
        href={`/clientes/${v.client_id}?aba=${v.product}&semana=${v.week_start ?? ""}`}
        className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-apoio hover:text-texto"
      >
        <ChevronLeft size={14} /> {v.client_name}
      </Link>
      <Titulo
        sub={
          <>
            {PRODUCT_LABEL[v.product]} · publica {dia(v.publish_on)} · entrega {dataHora(v.delivery_at, tz)}
          </>
        }
        acoes={<Etiqueta tom={tomDoEstado(v.state)}>{rotuloDoEstado(v.state, v.substep)}</Etiqueta>}
      >
        {v.topic_title ?? v.title ?? "Sem tema ainda"}
      </Titulo>
      <Aviso ok={sp.ok} erro={sp.erro} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-5">
          <Cartao>
            <h2 className="font-titulo text-sm font-bold">Tema</h2>
            {tema ? (
              <div className="mt-2 text-sm">
                <div className="font-semibold">{tema.title}</div>
                <div className="mt-1 text-xs text-apoio">
                  {TOPIC_ORIGIN_LABEL[tema.origin]}
                  {tema.angle ? ` · ângulo: ${tema.angle}` : ""}
                </div>
                {tema.notes ? <p className="mt-2 whitespace-pre-line text-apoio">{tema.notes}</p> : null}
              </div>
            ) : v.topic_title ? (
              <p className="mt-2 text-sm">{v.topic_title} <span className="text-xs text-apoio">(escrito à mão, fora do banco de temas)</span></p>
            ) : (
              <p className="mt-2 text-sm text-apoio">
                Sem tema. No prazo do tema ({dataHora(v.topic_due_at, tz)}) a pauta usa o próximo da fila do cliente ou da reserva.
              </p>
            )}
            {temaMuda ? (
              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-linha pt-4 text-sm md:grid-cols-2">
                <EscolherTema pieceId={id} temaAtual={v.topic_id} temas={temas} aqui={aqui} />
                {v.topic_id ? (
                  <form action={tirarTemaAction.bind(null, aqui, id)}>
                    <Botao variante="contorno" type="submit" className="w-full">
                      Tirar o tema (volta ao topo da fila)
                    </Botao>
                  </form>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-xs text-apoio">Com o roteiro aprovado, o tema fica fixo.</p>
            )}
          </Cartao>

          <Cartao>
            <h2 className="font-titulo text-sm font-bold">Roteiro</h2>
            <p className="mt-2 text-sm text-apoio">
              Versões, conferência e aprovação do roteiro chegam na próxima parte da etapa 2. A geração pelo Claude fica desligada até haver chave e teto de custo.
            </p>
          </Cartao>

          <Cartao>
            <h2 className="font-titulo text-sm font-bold">Histórico</h2>
            {!historico?.length ? (
              <Vazio>Nada registrado ainda.</Vazio>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-linha text-xs">
                {historico.map((e) => (
                  <li key={e.id} className="py-2">
                    <span className="text-apoio">{quando(e.at)}</span> · {e.actor_kind === "owner" ? "Rubens" : "Sistema"} ·{" "}
                    {e.entity === "content_slots" ? "vaga" : "peça"} {e.action === "insert" ? "criada" : e.action === "update" ? "alterada" : e.action}
                    {e.action === "update" ? <div className="mt-0.5 font-mono text-[11px] text-apoio">{mudancas(e.changes)}</div> : null}
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        </div>

        <aside className="flex flex-col gap-4">
          <Cartao>
            <h2 className="font-titulo text-sm font-bold">Fontes</h2>
            <p className="mt-1 text-xs text-apoio">Número ou fato no roteiro só com fonte aqui. A conferência do roteiro usa estas fontes.</p>
            <ul className="mt-3 flex flex-col gap-2 text-xs">
              {(fontes ?? []).map((f) => (
                <li key={f.id} className="rounded-2xl border border-linha p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold">{f.title ?? (f.url ? new URL(f.url).hostname : "Trecho")}</span>
                    <form action={removerFonteAction.bind(null, aqui, f.id)}>
                      <button className="text-apoio hover:text-erro">remover</button>
                    </form>
                  </div>
                  {f.url ? (
                    <a href={f.url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex items-center gap-1 break-all text-apoio underline">
                      {f.url} <ExternalLink size={11} />
                    </a>
                  ) : null}
                  {f.excerpt ? <p className="mt-1 line-clamp-4 whitespace-pre-line text-apoio">{f.excerpt}</p> : null}
                </li>
              ))}
            </ul>
            <details className="mt-3">
              <summary className="cursor-pointer font-titulo text-sm font-semibold">+ Fonte</summary>
              <form action={adicionarFonteAction.bind(null, aqui, id)} className="mt-3 flex flex-col gap-3">
                <Rotulo texto="Link">
                  <input className="campo" name="url" type="url" placeholder="https://" />
                </Rotulo>
                <Rotulo texto="Título (opcional)">
                  <input className="campo" name="titulo" />
                </Rotulo>
                <Rotulo texto="Trecho" ajuda="Link, trecho ou os dois">
                  <textarea className="campo min-h-24" name="trecho" />
                </Rotulo>
                <Botao variante="contorno" type="submit">
                  Anexar fonte
                </Botao>
              </form>
            </details>
          </Cartao>
        </aside>
      </div>
    </>
  );
}
