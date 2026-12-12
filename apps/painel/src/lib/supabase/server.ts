import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@haion/db";
import { env } from "../env";

/**
 * Cliente do Supabase do painel. Só no servidor: a chave secreta fica no Worker e nunca vai ao navegador.
 * Quem chega aqui já passou pelo acesso por link (middleware e exigirDono).
 * O cabeçalho x-haion-ator faz a auditoria registrar as ações como do dono, e não do sistema.
 */
export function supabaseServidor() {
  return createClient<Database>(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "x-haion-ator": "dono" } },
  });
}
