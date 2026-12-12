import { redirect } from "next/navigation";

// Utilitários de formulário das server actions.

export function texto(fd: FormData, nome: string): string | null {
  const v = fd.get(nome);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

export function obrigatorio(fd: FormData, nome: string, rotulo: string): string {
  const v = texto(fd, nome);
  if (!v) throw new Error(`${rotulo} é obrigatório`);
  return v;
}

export function inteiro(fd: FormData, nome: string, padrao: number, min = 0, max = 14): number {
  const v = texto(fd, nome);
  if (v === null) return padrao;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`Valor inválido em ${nome}: use um número de ${min} a ${max}`);
  return n;
}

export function lista(fd: FormData, nome: string): string[] {
  return (texto(fd, nome) ?? "")
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Volta para a página de origem com a mensagem de sucesso ou de erro. */
export function voltar(destino: string, msg: { ok?: string; erro?: string }): never {
  const url = new URL(destino, "http://x");
  url.searchParams.delete("ok");
  url.searchParams.delete("erro");
  if (msg.ok) url.searchParams.set("ok", msg.ok);
  if (msg.erro) url.searchParams.set("erro", msg.erro);
  redirect(url.pathname + url.search + url.hash);
}

export function checar(contexto: string, error: { message: string } | null) {
  if (error) throw new Error(`${contexto}: ${error.message}`);
}
