import Link from "next/link";
import { Cartao, Titulo, Vazio } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { quando } from "@/lib/formato";

const ENTIDADE: Record<string, string> = {
  clients: "cliente",
  client_profiles: "ficha",
  client_products: "produto",
  client_channels: "rede",
  cadence_rules: "cadência",
  weekly_cycles: "semana",
  content_slots: "vaga",
  content_pieces: "peça",
  app_settings: "preferência",
  app_owners: "acesso",
  niche_nodes: "nicho",
  alerts: "alerta",
  topic_bank: "tema",
  client_materials: "material",
  piece_sources: "fonte",
};
const ACAO: Record<string, string> = { insert: "criou", update: "alterou", delete: "apagou", view: "viu", download: "baixou", approve: "aprovou" };

function resumo(changes: unknown, acao: string): string {
  if (!changes || typeof changes !== "object") return "";
  if (acao === "update") {
    return Object.entries(changes as Record<string, { de: unknown; para: unknown }>)
      .map(([k, v]) => `${k}: ${JSON.stringify(v?.de)} → ${JSON.stringify(v?.para)}`)
      .join(" · ");
  }
  return "";
}

export default async function Auditoria({ searchParams }: { searchParams: Promise<{ entidade?: string; cliente?: string; acao?: string }> }) {
  const sp = await searchParams;
  const db = await dbDoDono();
  let q = db.from("audit_events").select("*").order("at", { ascending: false }).limit(300);
  if (sp.entidade) q = q.eq("entity", sp.entidade);
  if (sp.cliente) q = q.eq("client_id", sp.cliente);
  if (sp.acao) q = q.eq("action", sp.acao);
  const [{ data: eventos }, { data: clientes }] = await Promise.all([q, db.from("clients").select("id, display_name")]);
  const nome = new Map((clientes ?? []).map((c) => [c.id, c.display_name]));

  return (
    <>
      <Titulo sub="Quem fez o quê, quando e em qual registro. Só cresce: nada aqui é editado ou apagado.">Auditoria</Titulo>
      <form className="mb-4 flex flex-wrap items-end gap-3 text-sm">
        <select className="campo w-44" name="entidade" defaultValue={sp.entidade ?? ""}>
          <option value="">Todas as entidades</option>
          {Object.entries(ENTIDADE).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="campo w-36" name="acao" defaultValue={sp.acao ?? ""}>
          <option value="">Todas as ações</option>
          {Object.entries(ACAO).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="campo w-56" name="cliente" defaultValue={sp.cliente ?? ""}>
          <option value="">Todos os clientes</option>
          {(clientes ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name}
            </option>
          ))}
        </select>
        <button className="h-10 rounded-full border border-linha bg-branco px-4 font-titulo text-xs font-semibold">Filtrar</button>
        <Link href="/auditoria" className="text-xs text-apoio underline">
          limpar
        </Link>
      </form>
      {!eventos?.length ? (
        <Vazio>Nenhum registro.</Vazio>
      ) : (
        <Cartao className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-linha text-left text-xs text-apoio">
              <tr>
                <th className="px-4 py-3 font-semibold">Quando</th>
                <th className="px-4 py-3 font-semibold">Quem</th>
                <th className="px-4 py-3 font-semibold">O quê</th>
                <th className="px-4 py-3 font-semibold">Cliente</th>
                <th className="px-4 py-3 font-semibold">Detalhe</th>
              </tr>
            </thead>
            <tbody>
              {eventos.map((e) => (
                <tr key={e.id} className="border-b border-linha align-top last:border-0">
                  <td className="whitespace-nowrap px-4 py-2 text-xs text-apoio">{quando(e.at)}</td>
                  <td className="px-4 py-2 text-xs">{e.actor_kind === "owner" ? "Rubens" : "Sistema"}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-xs">
                    {ACAO[e.action] ?? e.action} {ENTIDADE[e.entity] ?? e.entity}
                  </td>
                  <td className="px-4 py-2 text-xs">{e.client_id ? (nome.get(e.client_id) ?? "cliente apagado") : "—"}</td>
                  <td className="max-w-xl px-4 py-2 font-mono text-[11px] text-apoio">{resumo(e.changes, e.action)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>
      )}
    </>
  );
}
