import { PRODUCT_LABEL } from "@haion/db";
import Link from "next/link";
import { ListaAlertas } from "@/components/alertas";
import { Aviso, Cartao, Etiqueta, Numero, Titulo, Vazio } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { dataHora, rotuloDoEstado, tomDoEstado } from "@/lib/formato";

// Caixa "Esperando você": o que precisa do Rubens, com o prazo. Um clique leva à peça.
const ESPERANDO = ["awaiting_script_approval", "awaiting_final_approval", "needs_owner", "failed"] as const;

export default async function Inicio({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const db = await dbDoDono();
  const agora = new Date().toISOString();
  const [{ data: esperando }, { data: pendentes }, { data: alertas }, { count: proximas }] = await Promise.all([
    db
      .from("slot_board")
      .select("*")
      .eq("slot_status", "active")
      .in("state", [...ESPERANDO])
      .order("delivery_at")
      .limit(100),
    db.from("slot_board").select("*").eq("is_pending", true).order("delivery_at").limit(100),
    db.from("alerts").select("*, clients(display_name)").eq("status", "open").order("created_at", { ascending: false }).limit(20),
    db.from("content_slots").select("id", { count: "exact", head: true }).eq("status", "active").gt("delivery_at", agora),
  ]);

  const itens = new Map<string, NonNullable<typeof esperando>[number] & { motivo: string }>();
  for (const p of pendentes ?? []) itens.set(p.slot_id!, { ...p, motivo: "Pendente: a entrega passou" });
  for (const e of esperando ?? []) if (!itens.has(e.slot_id!)) itens.set(e.slot_id!, { ...e, motivo: rotuloDoEstado(e.state) });
  const lista = [...itens.values()].sort((a, b) => Date.parse(a.delivery_at!) - Date.parse(b.delivery_at!));

  return (
    <>
      <Titulo sub="O que precisa de você agora. O resto fica nos clientes e no calendário.">Início</Titulo>
      <Aviso ok={sp.ok} erro={sp.erro} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <Cartao>
          <h2 className="mb-3 font-titulo text-lg font-bold">Esperando você</h2>
          {lista.length === 0 ? (
            <Vazio>Nada esperando você agora.</Vazio>
          ) : (
            <ul className="flex flex-col divide-y divide-linha">
              {lista.map((v) => (
                <li key={v.slot_id}>
                  <Link
                    href={`/clientes/${v.client_id}?aba=${v.product}&semana=${v.week_start}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-fundo"
                  >
                    <div className="min-w-0">
                      <div className="font-titulo text-sm font-semibold">
                        {v.client_name} · {PRODUCT_LABEL[v.product!]}
                      </div>
                      <div className="text-xs text-apoio">{v.topic_title ?? v.title ?? "Sem tema ainda"}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {v.is_pending ? <Etiqueta tom="esperando">Pendente</Etiqueta> : null}
                      <Etiqueta tom={tomDoEstado(v.state)}>{rotuloDoEstado(v.state, v.substep)}</Etiqueta>
                      <span className="text-xs text-apoio">entrega {dataHora(v.delivery_at, v.timezone!)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <div className="flex flex-col gap-6">
          <Cartao className="grid grid-cols-2 gap-4">
            <Numero valor={proximas ?? 0} rotulo="vagas com entrega por vir" />
            <Numero valor={alertas?.length ?? 0} rotulo="alertas abertos" />
          </Cartao>
          <Cartao>
            <h2 className="font-titulo text-sm font-bold">Custos do mês</h2>
            <p className="mt-2 text-sm text-apoio">Entram na etapa 3, com os tetos e o registro de cada chamada paga.</p>
          </Cartao>
        </div>
      </div>
      <Cartao className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-titulo text-lg font-bold">Alertas</h2>
          <Link href="/alertas" className="text-xs text-apoio underline">
            todos
          </Link>
        </div>
        {alertas?.length ? <ListaAlertas alertas={alertas} destino="/" /> : <Vazio>Nenhum alerta aberto.</Vazio>}
      </Cartao>
    </>
  );
}
