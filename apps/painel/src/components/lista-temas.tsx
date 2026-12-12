"use client";

import { GripVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { reordenarTemas } from "@/app/(painel)/pauta/actions";

export interface ItemTema {
  id: string;
  titulo: string;
  detalhe: string;
  acoes: ReactNode;
}

/** Fila de temas engatilhados: arrastar para reordenar. */
export function ListaTemas({ clientId, itens }: { clientId: string; itens: ItemTema[] }) {
  const [ordem, setOrdem] = useState(itens.map((i) => i.id));
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, comecar] = useTransition();
  const router = useRouter();
  const porId = new Map(itens.map((i) => [i.id, i]));
  // A lista do servidor manda: se mudou (tema novo, tema usado), recomeça dela.
  const chave = itens.map((i) => i.id).join(",");
  const [chaveAtual, setChaveAtual] = useState(chave);
  if (chave !== chaveAtual) {
    setChaveAtual(chave);
    setOrdem(itens.map((i) => i.id));
  }

  function soltar(alvo: string) {
    if (!arrastando || arrastando === alvo) return;
    const nova = ordem.filter((id) => id !== arrastando);
    nova.splice(nova.indexOf(alvo), 0, arrastando);
    setOrdem(nova);
    setArrastando(null);
    comecar(async () => {
      const r = await reordenarTemas(clientId, nova);
      if (r.erro) {
        setErro(r.erro);
        setOrdem(itens.map((i) => i.id));
      } else {
        setErro(null);
        router.refresh();
      }
    });
  }

  return (
    <div>
      {erro ? <p className="mb-2 text-xs text-erro">{erro}</p> : null}
      <ol className={`flex flex-col gap-2 ${salvando ? "opacity-70" : ""}`}>
        {ordem.map((id, i) => {
          const t = porId.get(id);
          if (!t) return null;
          return (
            <li
              key={id}
              draggable
              onDragStart={() => setArrastando(id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => soltar(id)}
              onDragEnd={() => setArrastando(null)}
              className={`rounded-2xl border border-linha bg-branco p-3 ${arrastando === id ? "opacity-40" : ""}`}
            >
              <div className="flex items-start gap-2">
                <GripVertical size={16} className="mt-0.5 shrink-0 cursor-grab text-slate" aria-label="Arrastar para reordenar" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">
                    <span className="mr-1 text-xs text-apoio">{i + 1}.</span>
                    {t.titulo}
                  </div>
                  <div className="text-xs text-apoio">{t.detalhe}</div>
                  <div className="mt-2">{t.acoes}</div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
