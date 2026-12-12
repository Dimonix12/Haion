import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseServidor } from "./supabase/server";

/** Sessão do Rubens. Sem login: vai para /entrar. Logado mas não é o dono: /sem-acesso. */
export const exigirDono = cache(async () => {
  const db = await supabaseServidor();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/entrar");
  const { data } = await db.from("app_owners").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/sem-acesso");
  return { db, user };
});

export async function dbDoDono() {
  return (await exigirDono()).db;
}
