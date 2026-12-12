import { Menu } from "@/components/menu";
import { exigirDono } from "@/lib/acesso";
import { EsquecerAparelho } from "@/components/esquecer-aparelho";

export const dynamic = "force-dynamic";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const { db } = await exigirDono();

  const { count } = await db.from("alerts").select("id", { count: "exact", head: true }).eq("status", "open");

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col border-r border-linha bg-branco px-4 py-6">
        <div className="mb-8 px-4 font-titulo text-xl font-extrabold tracking-tight">
          haion<span className="text-ciano">.</span>
        </div>
        <Menu alertasAbertos={count ?? 0} />
        <div className="mt-auto px-4">
          <p className="text-xs text-apoio">Aparelho lembrado</p>
          <EsquecerAparelho />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-8 py-8">{children}</main>
    </div>
  );
}
