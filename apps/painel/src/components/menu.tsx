"use client";

import { Bell, CalendarDays, Gauge, House, Lightbulb, ScrollText, SlidersHorizontal, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/", rotulo: "Início", icone: House },
  { href: "/clientes", rotulo: "Clientes", icone: Users },
  { href: "/temas", rotulo: "Temas", icone: Lightbulb },
  { href: "/calendario", rotulo: "Calendário", icone: CalendarDays },
  { href: "/alertas", rotulo: "Alertas", icone: Bell },
  { href: "/operacao", rotulo: "Operação", icone: Gauge },
  { href: "/auditoria", rotulo: "Auditoria", icone: ScrollText },
  { href: "/preferencias", rotulo: "Preferências", icone: SlidersHorizontal },
];

export function Menu({ alertasAbertos }: { alertasAbertos: number }) {
  const caminho = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {ITENS.map(({ href, rotulo, icone: Icone }) => {
        const ativo = href === "/" ? caminho === "/" : caminho.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex h-10 items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors ${
              ativo ? "bg-ciano-claro text-texto" : "text-apoio hover:bg-fundo hover:text-texto"
            }`}
          >
            <Icone size={18} className={ativo ? "text-texto" : "text-slate"} aria-hidden />
            <span className="flex-1">{rotulo}</span>
            {href === "/alertas" && alertasAbertos > 0 ? (
              <span className="rounded-full bg-alerta px-2 text-xs font-bold text-texto">{alertasAbertos}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
