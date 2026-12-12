import { addDiasISO } from "@haion/agenda";
import { PRODUCT_LABEL, type ViewRow } from "@haion/db";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Cartao, Etiqueta, Titulo, Vazio } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { dataHora, dia, diaLongo, hojeISO, rotuloDoEstado, segundaDe, somarSemanas, tomDoEstado } from "@/lib/formato";

export default async function Calendario({ searchParams }: { searchParams: Promise<{ semana?: string; produto?: string }> }) {
  const sp = await searchParams;
  const semana = segundaDe(sp.semana && /^\d{4}-\d{2}-\d{2}$/.test(sp.semana) ? sp.semana : hojeISO());
  const db = await dbDoDono();
  let q = db
    .from("slot_board")
    .select("*")
    .eq("week_start", semana)
    .neq("slot_status", "cancelled")
    .order("delivery_at")
    .order("client_name");
  if (sp.produto === "duo" || sp.produto === "editorial") q = q.eq("product", sp.produto);
  const { data: vagas } = await q;

  const dias = Array.from({ length: 7 }, (_, i) => addDiasISO(semana, i));
  const porDia = new Map<string, ViewRow<"slot_board">[]>(dias.map((d) => [d, []]));
  const fora: ViewRow<"slot_board">[] = [];
  for (const v of vagas ?? []) (porDia.get(v.publish_on!) ?? fora).push(v);
  const link = (s: string, p = sp.produto) => `/calendario?semana=${s}${p ? `&produto=${p}` : ""}`;

  return (
    <>
      <Titulo
        sub="Todas as vagas de todos os clientes, pela data prevista de publicação. Prazos no fuso de cada cliente."
        acoes={
          <div className="flex items-center gap-2 text-sm">
            {[undefined, "duo", "editorial"].map((p) => (
              <Link
                key={p ?? "todos"}
                href={link(semana, p)}
                className={`rounded-full px-3 py-1 font-titulo text-xs font-semibold ${sp.produto === p ? "bg-ciano-claro" : "text-apoio hover:text-texto"}`}
              >
                {p ? PRODUCT_LABEL[p as "duo"] : "Todos"}
              </Link>
            ))}
          </div>
        }
      >
        Calendário
      </Titulo>
      <div className="mb-5 flex items-center gap-2">
        <Link className="rounded-full border border-linha bg-branco p-2 hover:border-slate" href={link(somarSemanas(semana, -1))} aria-label="Semana anterior">
          <ChevronLeft size={16} />
        </Link>
        <h2 className="font-titulo text-lg font-bold">Semana de {diaLongo(semana)}</h2>
        <Link className="rounded-full border border-linha bg-branco p-2 hover:border-slate" href={link(somarSemanas(semana, 1))} aria-label="Próxima semana">
          <ChevronRight size={16} />
        </Link>
        <Link className="ml-2 text-xs text-apoio underline" href={link(segundaDe(hojeISO()))}>
          hoje
        </Link>
        <span className="ml-auto text-sm text-apoio">{vagas?.length ?? 0} vaga(s)</span>
      </div>

      {!vagas?.length ? (
        <Vazio>Nenhuma vaga nesta semana.</Vazio>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 xl:grid-cols-7">
          {dias.map((d) => (
            <div key={d} className="flex min-h-40 flex-col gap-2 rounded-cartao border border-linha bg-branco p-3">
              <div className={`font-titulo text-xs font-bold uppercase ${d === hojeISO() ? "text-solar" : "text-apoio"}`}>{dia(d)}</div>
              {porDia.get(d)!.map((v) => (
                <ItemVaga key={v.slot_id} v={v} />
              ))}
            </div>
          ))}
        </div>
      )}
      {fora.length ? (
        <Cartao className="mt-4">
          <h3 className="mb-2 font-titulo text-sm font-bold">Publicação fora desta semana</h3>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {fora.map((v) => (
              <ItemVaga key={v.slot_id} v={v} />
            ))}
          </div>
        </Cartao>
      ) : null}
    </>
  );
}

function ItemVaga({ v }: { v: ViewRow<"slot_board"> }) {
  const pulada = v.slot_status === "skipped";
  return (
    <Link
      href={`/clientes/${v.client_id}?aba=${v.product}&semana=${v.week_start}`}
      className={`flex flex-col gap-1 rounded-2xl border border-linha p-2.5 hover:border-slate ${pulada ? "opacity-50" : ""}`}
    >
      <div className="font-titulo text-xs font-semibold">{v.client_name}</div>
      <div className="text-[11px] text-apoio">
        {PRODUCT_LABEL[v.product!]}
        {v.kind !== "cadence" ? ` · ${v.kind === "extra" ? "extra" : "manual"}` : ""}
      </div>
      <div className="flex flex-wrap gap-1">
        <Etiqueta tom={tomDoEstado(v.state)}>{pulada ? "Pulada" : rotuloDoEstado(v.state, v.substep)}</Etiqueta>
        {v.is_pending ? <Etiqueta tom="esperando">Pendente</Etiqueta> : null}
      </div>
      <div className="text-[11px] text-apoio">entrega {dataHora(v.delivery_at, v.timezone!)}</div>
    </Link>
  );
}
