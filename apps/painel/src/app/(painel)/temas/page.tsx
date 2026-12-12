import { TOPIC_STATUS_LABEL } from "@haion/db";
import Link from "next/link";
import { adicionarReservaAction, aprovarReservaAction, descartarTemaAction } from "../pauta/actions";
import { Aviso, Botao, Cartao, Etiqueta, Rotulo, Titulo, Vazio } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { quando } from "@/lib/formato";

type Busca = { no?: string; ok?: string; erro?: string };

/** Reserva de temas perenes por profissão (seção 7): usada quando a fila do cliente acaba. */
export default async function Temas({ searchParams }: { searchParams: Promise<Busca> }) {
  const sp = await searchParams;
  const db = await dbDoDono();
  const [{ data: nos }, { data: contagem }] = await Promise.all([
    db.from("niche_nodes").select("id, name, level, parent_id").in("level", ["area", "profession", "specialty"]).order("name"),
    db.from("topic_bank").select("niche_node_id, status").is("client_id", null).in("status", ["available", "pending_approval"]),
  ]);
  const profissoes = (nos ?? []).filter((n) => n.level === "profession");
  const areas = new Map((nos ?? []).filter((n) => n.level === "area").map((n) => [n.id, n.name]));
  const conta = (id: string, st: string) => (contagem ?? []).filter((c) => c.niche_node_id === id && c.status === st).length;
  const no = profissoes.find((p) => p.id === sp.no) ?? null;
  const aqui = no ? `/temas?no=${no.id}` : "/temas";

  const { data: temas } = no
    ? await db
        .from("topic_bank")
        .select("id, title, angle, status, created_at")
        .is("client_id", null)
        .eq("niche_node_id", no.id)
        .in("status", ["pending_approval", "available"])
        .order("status")
        .order("created_at")
    : { data: null };
  const { data: clientes } = no
    ? await db.from("clients").select("id, display_name").eq("niche_node_id", no.id).neq("status", "cancelled").order("display_name")
    : { data: null };

  return (
    <>
      <Titulo sub="Temas perenes de cada profissão, aprovados uma vez. A pauta usa a reserva só quando a fila do cliente acaba.">Reserva de temas</Titulo>
      <Aviso ok={sp.ok} erro={sp.erro} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[280px_1fr]">
        <Cartao className="self-start">
          <h2 className="font-titulo text-sm font-bold">Profissões</h2>
          {profissoes.length === 0 ? (
            <p className="mt-2 text-sm text-apoio">Nenhuma profissão cadastrada ainda. Elas nascem no cadastro do cliente.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {profissoes.map((p) => {
                const ok = conta(p.id, "available");
                const pend = conta(p.id, "pending_approval");
                return (
                  <li key={p.id}>
                    <Link
                      href={`/temas?no=${p.id}`}
                      className={`flex items-center justify-between gap-2 rounded-full px-3 py-1.5 ${p.id === no?.id ? "bg-ciano-claro" : "hover:bg-fundo"}`}
                    >
                      <span>
                        {p.name}
                        {p.parent_id && areas.get(p.parent_id) ? <span className="text-xs text-apoio"> · {areas.get(p.parent_id)}</span> : null}
                      </span>
                      <span className="flex gap-1">
                        {pend > 0 ? <Etiqueta tom="esperando">{pend}</Etiqueta> : null}
                        <Etiqueta tom={ok > 0 ? "ok" : "neutro"}>{ok}</Etiqueta>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>

        {no ? (
          <div className="flex flex-col gap-5">
            <Cartao>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-titulo text-lg font-bold">{no.name}</h2>
                <span className="text-xs text-apoio">
                  Clientes: {(clientes ?? []).map((c) => c.display_name).join(", ") || "nenhum ainda"}
                </span>
              </div>
              {(temas ?? []).length === 0 ? (
                <p className="mt-3 text-sm text-apoio">Reserva vazia. Escreva abaixo temas que servem para qualquer cliente desta profissão.</p>
              ) : (
                <ul className="mt-3 flex flex-col divide-y divide-linha">
                  {(temas ?? []).map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0 flex-1">
                        {t.title}
                        {t.angle ? <span className="text-apoio"> · {t.angle}</span> : null}
                        <span className="block text-xs text-apoio">desde {quando(t.created_at)}</span>
                      </span>
                      <span className="flex items-center gap-2 text-xs">
                        <Etiqueta tom={t.status === "available" ? "ok" : "esperando"}>{t.status === "available" ? "Aprovado" : TOPIC_STATUS_LABEL[t.status]}</Etiqueta>
                        {t.status === "pending_approval" ? (
                          <form action={aprovarReservaAction.bind(null, aqui, t.id)}>
                            <button className="rounded-full bg-ciano px-3 py-1 font-semibold">Aprovar</button>
                          </form>
                        ) : null}
                        <form action={descartarTemaAction.bind(null, aqui, t.id)}>
                          <button className="rounded-full border border-linha px-3 py-1 text-apoio hover:border-erro hover:text-erro">Tirar</button>
                        </form>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Cartao>
            <Cartao>
              <h3 className="font-titulo text-sm font-bold">Acrescentar à reserva</h3>
              <form action={adicionarReservaAction.bind(null, aqui, no.id)} className="mt-3 flex flex-col gap-3">
                <Rotulo texto="Temas" ajuda="Um por linha. Escritos por você, já entram aprovados.">
                  <textarea className="campo min-h-32" name="temas" required />
                </Rotulo>
                <div>
                  <Botao type="submit">Pôr na reserva</Botao>
                </div>
              </form>
              <p className="mt-4 border-t border-linha pt-3 text-xs text-apoio">
                Gerar a reserva com o Claude (com sua aprovação, tema a tema) fica desligado até haver chave da Anthropic e teto de custo.
              </p>
            </Cartao>
          </div>
        ) : (
          <Vazio>Escolha uma profissão para ver e completar a reserva.</Vazio>
        )}
      </div>
    </>
  );
}
