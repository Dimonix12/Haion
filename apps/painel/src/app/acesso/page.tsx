import { codigoConfigurado } from "@/lib/aparelho";
import { Acesso } from "./acesso";

export const dynamic = "force-dynamic";

export default function PaginaAcesso() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-cartao border border-linha bg-branco p-8">
        <div className="mb-6 font-titulo text-2xl font-extrabold tracking-tight">
          haion<span className="text-ciano">.</span>
        </div>
        <Acesso configurado={codigoConfigurado() !== null} />
      </div>
    </main>
  );
}
