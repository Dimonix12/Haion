import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="mx-auto mt-24 max-w-md text-center">
      <h1 className="font-titulo text-xl font-bold">Não encontrado</h1>
      <Link href="/" className="mt-4 inline-block text-sm underline">
        Voltar ao início
      </Link>
    </main>
  );
}
