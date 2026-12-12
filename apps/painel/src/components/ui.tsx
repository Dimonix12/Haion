import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variante = "primario" | "escuro" | "contorno" | "perigo" | "discreto";

const BOTAO_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full font-titulo text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap";
const BOTAO_VARIANTE: Record<Variante, string> = {
  primario: "h-11 px-5 bg-ciano text-texto hover:bg-[#3cc4c8]",
  escuro: "h-11 px-5 bg-texto text-branco hover:bg-black",
  contorno: "h-11 px-5 border border-linha bg-branco text-texto hover:border-slate",
  perigo: "h-11 px-5 border border-erro/40 bg-branco text-erro hover:bg-erro-claro",
  discreto: "h-9 px-3 text-apoio hover:text-texto hover:bg-linha/60",
};

export function classeBotao(v: Variante = "primario", extra = "") {
  return `${BOTAO_BASE} ${BOTAO_VARIANTE[v]} ${extra}`;
}

export function Botao({ variante = "primario", className = "", ...props }: ComponentProps<"button"> & { variante?: Variante }) {
  return <button className={classeBotao(variante, className)} {...props} />;
}

export function BotaoLink({ variante = "primario", className = "", ...props }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={classeBotao(variante, className)} {...props} />;
}

export type Tom = "neutro" | "trabalhando" | "esperando" | "ok" | "erro" | "destaque";
const TOM_PONTO: Record<Tom, string> = {
  neutro: "bg-slate",
  trabalhando: "bg-ciano",
  esperando: "bg-alerta",
  ok: "bg-sucesso",
  erro: "bg-erro",
  destaque: "bg-solar",
};

/** Status como etiqueta pequena com ponto colorido (nunca bloco grande). */
export function Etiqueta({ tom = "neutro", children, title }: { tom?: Tom; children: ReactNode; title?: string }) {
  return (
    <span title={title} className="inline-flex items-center gap-1.5 rounded-full border border-linha bg-branco px-2.5 py-0.5 font-titulo text-xs font-medium text-texto whitespace-nowrap">
      <span className={`h-1.5 w-1.5 rounded-full ${TOM_PONTO[tom]}`} aria-hidden />
      {children}
    </span>
  );
}

export function Cartao({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-cartao border border-linha bg-branco p-5 ${className}`}>{children}</section>;
}

export function Titulo({ children, sub, acoes }: { children: ReactNode; sub?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-titulo text-2xl font-bold tracking-tight">{children}</h1>
        {sub ? <p className="mt-1 text-sm text-apoio">{sub}</p> : null}
      </div>
      {acoes ? <div className="flex flex-wrap items-center gap-3">{acoes}</div> : null}
    </header>
  );
}

export function Rotulo({ texto, ajuda, children, className = "" }: { texto: string; ajuda?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="font-titulo text-xs font-semibold text-apoio">{texto}</span>
      {children}
      {ajuda ? <span className="text-xs text-apoio">{ajuda}</span> : null}
    </label>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-cartao border border-dashed border-linha p-6 text-center text-sm text-apoio">{children}</p>;
}

/** Aviso flutuante simples vindo de ?ok= ou ?erro= depois de uma ação. */
export function Aviso({ ok, erro }: { ok?: string; erro?: string }) {
  if (!ok && !erro) return null;
  return (
    <div
      role="status"
      className={`mb-5 rounded-2xl border px-4 py-3 text-sm ${erro ? "border-erro/30 bg-erro-claro text-texto" : "border-ciano/40 bg-ciano-claro text-texto"}`}
    >
      {erro ?? ok}
    </div>
  );
}

export function Numero({ valor, rotulo }: { valor: ReactNode; rotulo: string }) {
  return (
    <div>
      <div className="font-titulo text-3xl font-bold text-slate">{valor}</div>
      <div className="mt-1 text-xs text-apoio">{rotulo}</div>
    </div>
  );
}
