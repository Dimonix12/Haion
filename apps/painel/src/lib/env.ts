import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Lê uma variável do servidor (Cloudflare em produção, .dev.vars ou .env.local em desenvolvimento). */
export function env(nome: "SUPABASE_URL" | "SUPABASE_SECRET_KEY"): string {
  let valor = process.env[nome];
  if (!valor) {
    try {
      valor = (getCloudflareContext().env as unknown as Record<string, string | undefined>)[nome];
    } catch {
      // fora do Worker
    }
  }
  if (!valor) throw new Error(`Variável ${nome} não configurada no servidor`);
  return valor;
}
