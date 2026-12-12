"use client";

import { useEffect, useState } from "react";

type Estado = "lendo" | "sem_link" | "entrando" | "invalido" | "erro";

function codigoNovo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(48));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function Acesso({ configurado }: { configurado: boolean }) {
  const [estado, setEstado] = useState<Estado>("lendo");
  const [sugestao, setSugestao] = useState("");

  useEffect(() => {
    function ler() {
      const codigo = decodeURIComponent(window.location.hash.replace(/^#/, "")).trim();
      // Tira o código da barra de endereço e do histórico.
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
      if (!configurado) {
        setSugestao(codigoNovo());
        setEstado("sem_link");
        return;
      }
      if (!codigo) {
        setEstado((atual) => (atual === "lendo" ? "sem_link" : atual));
        return;
      }
      setEstado("entrando");
      fetch("/api/acesso", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ codigo }) })
        .then((r) => {
          if (r.ok) window.location.replace("/");
          else setEstado(r.status === 401 ? "invalido" : "erro");
        })
        .catch(() => setEstado("erro"));
    }
    ler();
    // O link colado numa aba que já está em /acesso só muda o #: lê de novo.
    window.addEventListener("hashchange", ler);
    return () => window.removeEventListener("hashchange", ler);
  }, [configurado]);

  if (!configurado) {
    const link = sugestao && typeof window !== "undefined" ? `${window.location.origin}/acesso#${sugestao}` : "";
    return (
      <div className="flex flex-col gap-4 text-sm">
        <h1 className="font-titulo text-lg font-bold">Falta o código de acesso</h1>
        <p className="text-apoio">
          O painel abre por um link secreto, sem login. Para ligar: copie o código abaixo (gerado agora, só neste navegador) e
          salve na Cloudflare como segredo <strong>HAION_CODIGO_ACESSO</strong> do Worker <strong>haion-painel</strong>.
        </p>
        <code className="break-all rounded-xl bg-fundo p-3 text-xs">{sugestao || "…"}</code>
        <p className="text-apoio">Depois de salvar, este é o seu link. Guarde nos favoritos e não compartilhe:</p>
        <code className="break-all rounded-xl bg-fundo p-3 text-xs">{link || "…"}</code>
        <p className="text-xs text-apoio">Se esta página for recarregada, aparece outro código: use o mesmo par de código e link.</p>
      </div>
    );
  }

  const textos: Record<Estado, { titulo: string; texto: string }> = {
    lendo: { titulo: "Abrindo…", texto: "" },
    entrando: { titulo: "Abrindo…", texto: "Lembrando este aparelho." },
    sem_link: {
      titulo: "Este aparelho ainda não tem acesso",
      texto: "Abra o painel pelo seu link de acesso. Depois disso, este aparelho fica lembrado.",
    },
    invalido: {
      titulo: "Link inválido",
      texto: "Este link não vale mais. Se o código foi trocado na Cloudflare, use o link novo.",
    },
    erro: { titulo: "Não deu para abrir agora", texto: "Tente de novo em instantes." },
  };
  const { titulo, texto } = textos[estado];
  return (
    <div className="flex flex-col gap-2 text-sm">
      <h1 className="font-titulo text-lg font-bold">{titulo}</h1>
      {texto && <p className="text-apoio">{texto}</p>}
    </div>
  );
}
