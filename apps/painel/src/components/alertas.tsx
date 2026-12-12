import type { Row } from "@haion/db";
import { resolverAlerta } from "@/app/(painel)/alertas/actions";
import { quando } from "@/lib/formato";
import { Etiqueta } from "./ui";

export function ListaAlertas({ alertas, destino }: { alertas: (Row<"alerts"> & { clients?: { display_name: string } | null })[]; destino: string }) {
  return (
    <ul className="flex flex-col divide-y divide-linha">
      {alertas.map((a) => (
        <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Etiqueta tom={a.status === "resolved" ? "ok" : a.severity === "critical" ? "erro" : "esperando"}>
                {a.status === "resolved" ? "Resolvido" : a.severity === "critical" ? "Crítico" : "Atenção"}
              </Etiqueta>
              <span className="font-titulo text-sm font-semibold">{a.title}</span>
            </div>
            {a.body ? <p className="mt-1 text-sm text-apoio">{a.body}</p> : null}
            <p className="mt-1 text-xs text-apoio">
              {quando(a.created_at)}
              {a.status === "resolved" && a.resolution ? ` · ${a.resolution}` : ""}
            </p>
          </div>
          {a.status === "open" ? (
            <form action={resolverAlerta.bind(null, destino, a.id)} className="flex items-center gap-2">
              <input className="campo h-9 w-44 text-xs" name="resolucao" placeholder="Como resolveu (opcional)" />
              <button className="h-9 rounded-full border border-linha px-3 font-titulo text-xs font-semibold hover:border-slate">Resolver</button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
