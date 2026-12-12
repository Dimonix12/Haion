import { CLIENT_STATUS_LABEL, PRODUCT_LABEL } from "@haion/db";
import Link from "next/link";
import { Aviso, BotaoLink, Etiqueta, Titulo, Vazio, type Tom } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";

const TOM_STATUS: Record<string, Tom> = { onboarding: "esperando", active: "ok", paused: "neutro", cancelled: "erro" };

export default async function Clientes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; todos?: string }> }) {
  const sp = await searchParams;
  const db = await dbDoDono();
  let q = db
    .from("clients")
    .select("id, display_name, name, profession, specialty, status, city, state, client_products(product, status)")
    .order("display_name");
  if (!sp.todos) q = q.neq("status", "cancelled");
  const { data: clientes, error } = await q;
  const { data: pendentes } = await db.from("slot_board").select("client_id").eq("is_pending", true);
  const pendPorCliente = new Map<string, number>();
  for (const p of pendentes ?? []) pendPorCliente.set(p.client_id!, (pendPorCliente.get(p.client_id!) ?? 0) + 1);

  return (
    <>
      <Titulo
        sub={`${clientes?.length ?? 0} cliente(s)${sp.todos ? "" : " (sem os cancelados)"}`}
        acoes={
          <>
            <Link className="text-sm text-apoio underline" href={sp.todos ? "/clientes" : "/clientes?todos=1"}>
              {sp.todos ? "Esconder cancelados" : "Mostrar cancelados"}
            </Link>
            <BotaoLink href="/clientes/novo">Novo cliente</BotaoLink>
          </>
        }
      >
        Clientes
      </Titulo>
      <Aviso ok={sp.ok} erro={sp.erro ?? error?.message} />
      {!clientes?.length ? (
        <Vazio>Nenhum cliente ainda. Cadastre o primeiro em “Novo cliente”.</Vazio>
      ) : (
        <div className="overflow-hidden rounded-cartao border border-linha bg-branco">
          <table className="w-full text-sm">
            <thead className="border-b border-linha text-left text-xs text-apoio">
              <tr>
                <th className="px-5 py-3 font-semibold">Cliente</th>
                <th className="px-5 py-3 font-semibold">Nicho</th>
                <th className="px-5 py-3 font-semibold">Produtos</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Pendentes</th>
              </tr>
            </thead>
            <tbody>
              {clientes.map((c) => (
                <tr key={c.id} className="border-b border-linha last:border-0 hover:bg-fundo">
                  <td className="px-5 py-3">
                    <Link href={`/clientes/${c.id}`} className="font-titulo font-semibold hover:underline">
                      {c.display_name}
                    </Link>
                    <div className="text-xs text-apoio">
                      {c.name}
                      {c.city ? ` · ${c.city}${c.state ? `/${c.state}` : ""}` : ""}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-apoio">
                    {c.profession ?? "—"}
                    {c.specialty && c.specialty !== "geral" ? ` · ${c.specialty}` : ""}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex gap-1.5">
                      {c.client_products.map((p) => (
                        <Etiqueta key={p.product} tom={p.status === "active" ? "ok" : p.status === "paused" ? "neutro" : "esperando"}>
                          {PRODUCT_LABEL[p.product]}
                        </Etiqueta>
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <Etiqueta tom={TOM_STATUS[c.status]}>{CLIENT_STATUS_LABEL[c.status]}</Etiqueta>
                  </td>
                  <td className="px-5 py-3 font-titulo font-semibold">
                    {pendPorCliente.get(c.id) ? <Etiqueta tom="esperando">{pendPorCliente.get(c.id)} pendente(s)</Etiqueta> : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
