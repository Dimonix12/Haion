import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { COOKIE_APARELHO, aparelhoLiberado } from "./aparelho";
import { supabaseServidor } from "./supabase/server";

/** Confere de novo (além do middleware) que este aparelho foi liberado pelo link. */
export const exigirDono = cache(async () => {
  const jar = await cookies();
  if (!(await aparelhoLiberado(jar.get(COOKIE_APARELHO)?.value))) redirect("/acesso");
  return { db: supabaseServidor() };
});

export async function dbDoDono() {
  return (await exigirDono()).db;
}
