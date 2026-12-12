import { createServerClient } from "@supabase/ssr";
import type { Database } from "@haion/db";
import { cookies } from "next/headers";
import { env } from "../env";

/** Cliente do Supabase com a sessão do Rubens. Só no servidor: a chave nunca vai ao navegador. */
export async function supabaseServidor() {
  const jar = await cookies();
  return createServerClient<Database>(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) jar.set(name, value, options);
        } catch {
          // Em Server Component não dá para gravar cookie; o middleware renova a sessão.
        }
      },
    },
  });
}
