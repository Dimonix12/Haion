/**
 * Acesso por link: o painel é só do Rubens e não pede login.
 * O link traz um código secreto longo (HAION_CODIGO_ACESSO, guardado como segredo no Worker).
 * Ao abrir o link, o aparelho recebe um cookie assinado com esse código e fica lembrado.
 * Trocar o código na Cloudflare desconecta todos os aparelhos de uma vez.
 * Roda no middleware (edge) e no servidor: só Web Crypto, sem APIs do Node.
 */

export const COOKIE_APARELHO = "haion_aparelho";
/** Perto do máximo que os navegadores aceitam (400 dias); renovado a cada visita. */
export const VALIDADE_SEGUNDOS = 60 * 60 * 24 * 395;
const TAMANHO_MINIMO = 32;

/** O código configurado, ou null se ainda não há um código forte. */
export function codigoConfigurado(): string | null {
  const valor = process.env.HAION_CODIGO_ACESSO?.trim();
  return valor && valor.length >= TAMANHO_MINIMO ? valor : null;
}

function base64url(bytes: ArrayBuffer): string {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Marca do aparelho: HMAC-SHA256 do texto fixo, com o código como chave. */
export async function marcaDoAparelho(codigo: string): Promise<string> {
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(codigo), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return base64url(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode("haion-aparelho-v1")));
}

/** Compara sem atalho, para não vazar por tempo de resposta. */
export function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
}

/** O aparelho com este cookie está liberado? */
export async function aparelhoLiberado(cookie: string | undefined): Promise<boolean> {
  const codigo = codigoConfigurado();
  if (!codigo || !cookie) return false;
  return iguais(cookie, await marcaDoAparelho(codigo));
}

export function opcoesDoCookie(seguro: boolean) {
  return { httpOnly: true, secure: seguro, sameSite: "lax" as const, path: "/", maxAge: VALIDADE_SEGUNDOS };
}
