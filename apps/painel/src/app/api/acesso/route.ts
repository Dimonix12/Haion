import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_APARELHO, codigoConfigurado, iguais, marcaDoAparelho, opcoesDoCookie } from "@/lib/aparelho";

/** Recebe o código do link (que vem depois do #, então não aparece em log) e lembra o aparelho. */
export async function POST(request: NextRequest) {
  const configurado = codigoConfigurado();
  if (!configurado) return NextResponse.json({ ok: false, motivo: "nao_configurado" }, { status: 503 });

  let codigo = "";
  try {
    const corpo = (await request.json()) as { codigo?: unknown };
    codigo = typeof corpo.codigo === "string" ? corpo.codigo.trim() : "";
  } catch {
    // corpo inválido
  }
  const [recebida, esperada] = await Promise.all([marcaDoAparelho(codigo), marcaDoAparelho(configurado)]);
  if (!codigo || !iguais(recebida, esperada)) {
    return NextResponse.json({ ok: false, motivo: "codigo_invalido" }, { status: 401 });
  }
  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.set(COOKIE_APARELHO, esperada, opcoesDoCookie(request.nextUrl.protocol === "https:"));
  return resposta;
}

/** Esquecer este aparelho. */
export async function DELETE() {
  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.delete(COOKIE_APARELHO);
  return resposta;
}
