import { Aviso, Cartao, Titulo } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";
import { quando } from "@/lib/formato";
import { salvarPreferencia } from "./actions";

export default async function Preferencias({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const db = await dbDoDono();
  const { data } = await db.from("app_settings").select("*").order("key");
  return (
    <>
      <Titulo sub="Todo número operacional mora aqui, nunca fixo no código. Tetos de custo e cortes do motor entram nas próximas etapas.">
        Preferências
      </Titulo>
      <Aviso ok={sp.ok} erro={sp.erro} />
      <Cartao>
        <ul className="flex flex-col divide-y divide-linha">
          {(data ?? []).map((s) => (
            <li key={s.key} className="grid grid-cols-1 gap-3 py-4 md:grid-cols-[1fr_minmax(280px,420px)]">
              <div>
                <div className="font-titulo text-sm font-semibold">{s.description || s.key}</div>
                <div className="mt-0.5 font-mono text-xs text-apoio">{s.key}</div>
                <div className="mt-0.5 text-xs text-apoio">alterado em {quando(s.updated_at)}</div>
              </div>
              <form action={salvarPreferencia.bind(null, s.key)} className="flex items-start gap-2">
                <textarea
                  className="campo min-h-10 font-mono text-xs"
                  name="valor"
                  rows={typeof s.value === "object" ? 3 : 1}
                  defaultValue={JSON.stringify(s.value)}
                />
                <button className="h-10 rounded-full border border-linha px-4 font-titulo text-xs font-semibold hover:border-slate">Salvar</button>
              </form>
            </li>
          ))}
        </ul>
      </Cartao>
    </>
  );
}
