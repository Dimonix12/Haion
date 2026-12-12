import "server-only";
import { cache } from "react";
import { supabaseServidor } from "./supabase/server";

/**
 * Sem trava de acesso por enquanto (decisão do Rubens). Ponto único para a trava voltar
 * quando a plataforma for compartilhada: todas as páginas e ações passam por aqui.
 */
export const exigirDono = cache(async () => ({ db: supabaseServidor() }));

export async function dbDoDono() {
  return (await exigirDono()).db;
}
