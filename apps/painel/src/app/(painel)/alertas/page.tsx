import Link from "next/link";
import { ListaAlertas } from "@/components/alertas";
import { Aviso, Cartao, Titulo, Vazio } from "@/components/ui";
import { dbDoDono } from "@/lib/acesso";

export default async function Alertas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; ver?: string }> }) {
  const sp = await searchParams;
  const db = await dbDoDono();
  const resolvidos = sp.ver === "resolvidos";
  const { data } = await db
    .from("alerts")
    .select("*, clients(display_name)")
    .eq("status", resolvidos ? "resolved" : "open")
    .order("created_at", { ascending: false })
    .limit(200);
  return (
    <>
      <Titulo
        sub="Prazos chegando, pendências e mudanças de cadência. A varredura fecha sozinha o que deixou de valer."
        acoes={
          <Link className="text-sm text-apoio underline" href={resolvidos ? "/alertas" : "/alertas?ver=resolvidos"}>
            {resolvidos ? "Ver abertos" : "Ver resolvidos"}
          </Link>
        }
      >
        Alertas {resolvidos ? "resolvidos" : "abertos"}
      </Titulo>
      <Aviso ok={sp.ok} erro={sp.erro} />
      {data?.length ? (
        <Cartao>
          <ListaAlertas alertas={data} destino="/alertas" />
        </Cartao>
      ) : (
        <Vazio>{resolvidos ? "Nenhum alerta resolvido ainda." : "Nenhum alerta aberto."}</Vazio>
      )}
    </>
  );
}
