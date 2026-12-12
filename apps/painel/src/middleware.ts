import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_APARELHO, aparelhoLiberado, opcoesDoCookie } from "@/lib/aparelho";

const PUBLICAS = ["/acesso", "/api/acesso"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const publica = PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/"));
  const cookie = request.cookies.get(COOKIE_APARELHO)?.value;
  const liberado = await aparelhoLiberado(cookie);

  let response: NextResponse;
  if (!liberado && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/acesso";
    url.search = "";
    response = NextResponse.redirect(url);
  } else {
    response = NextResponse.next({ request });
    // Renova a validade a cada visita: o aparelho fica lembrado enquanto for usado.
    if (liberado && cookie && !publica) {
      response.cookies.set(COOKIE_APARELHO, cookie, opcoesDoCookie(request.nextUrl.protocol === "https:"));
    }
  }
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
};
