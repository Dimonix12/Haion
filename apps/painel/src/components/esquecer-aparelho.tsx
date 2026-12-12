"use client";

import { LogOut } from "lucide-react";

/** Tira o acesso deste aparelho. Para voltar, é só abrir o link de acesso de novo. */
export function EsquecerAparelho() {
  async function esquecer() {
    if (!window.confirm("Esquecer este aparelho? Para voltar, abra o seu link de acesso de novo.")) return;
    await fetch("/api/acesso", { method: "DELETE" });
    window.location.replace("/acesso");
  }
  return (
    <button onClick={esquecer} className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-apoio hover:text-texto">
      <LogOut size={14} aria-hidden /> Esquecer este aparelho
    </button>
  );
}
