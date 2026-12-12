import { sair } from "../entrar/actions";

export default function SemAcesso() {
  return (
    <main className="mx-auto mt-24 max-w-md rounded-cartao border border-linha bg-branco p-8 text-center">
      <h1 className="font-titulo text-xl font-bold">Sem acesso</h1>
      <p className="mt-2 text-sm text-apoio">Este usuário entrou, mas não está liberado no painel da Haion. O acesso é só do Rubens.</p>
      <form action={sair} className="mt-6">
        <button className="text-sm font-semibold underline">Sair</button>
      </form>
    </main>
  );
}
