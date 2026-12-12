import { Aviso, Botao, Rotulo } from "@/components/ui";
import { entrar } from "./actions";

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form action={entrar} className="w-full max-w-sm rounded-cartao border border-linha bg-branco p-8">
        <div className="mb-6 font-titulo text-2xl font-extrabold tracking-tight">
          haion<span className="text-ciano">.</span>
        </div>
        <Aviso erro={erro} />
        <div className="flex flex-col gap-4">
          <Rotulo texto="E-mail">
            <input className="campo" type="email" name="email" autoComplete="username" required />
          </Rotulo>
          <Rotulo texto="Senha">
            <input className="campo" type="password" name="senha" autoComplete="current-password" required />
          </Rotulo>
          <Botao type="submit" className="mt-2 w-full">
            Entrar
          </Botao>
        </div>
      </form>
    </main>
  );
}
