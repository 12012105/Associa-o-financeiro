import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { lerConfigSupabase, type CookieParaGravar } from "./config";

export async function createClient() {
  // cookies() primeiro: marca a rota como dinâmica (nunca pré-gerada no build).
  const cookieStore = await cookies();
  const { url, chave } = lerConfigSupabase();

  return createServerClient(url, chave, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesParaGravar: CookieParaGravar[]) {
        try {
          cookiesParaGravar.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado a partir de um Server Component: o middleware renova a sessão.
        }
      },
    },
  });
}
