import { NextResponse } from "next/server";

/**
 * Sem trava de acesso por enquanto (decisão do Rubens: só ele usa e abre pelo endereço do painel).
 * Quando a plataforma for compartilhada, o acesso volta aqui (ver README).
 * O painel continua fora de buscadores e sem enviar o endereço para outros sites.
 */
export function middleware() {
  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
};
