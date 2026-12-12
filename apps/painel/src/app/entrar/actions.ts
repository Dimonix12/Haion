"use server";

import { redirect } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/server";

export async function entrar(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");
  if (!email || !senha) redirect("/entrar?erro=" + encodeURIComponent("Preencha e-mail e senha"));
  const db = await supabaseServidor();
  const { error } = await db.auth.signInWithPassword({ email, password: senha });
  if (error) redirect("/entrar?erro=" + encodeURIComponent("E-mail ou senha incorretos"));
  redirect("/");
}

export async function sair() {
  const db = await supabaseServidor();
  await db.auth.signOut();
  redirect("/entrar");
}
