import { createClient } from "@supabase/supabase-js";
import type { Database } from "@haion/db";

/** Cliente com a chave secreta do Supabase: só aqui, no Trigger.dev. Nunca no painel nem no navegador. */
export function supabaseServico() {
  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !chave) throw new Error("Configure SUPABASE_URL e SUPABASE_SECRET_KEY nas variáveis do Trigger.dev");
  return createClient<Database>(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
