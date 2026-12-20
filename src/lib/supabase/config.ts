import type { CookieOptions } from "@supabase/ssr";

// Aceita o nome novo (PUBLISHABLE_KEY) ou o nome anterior (ANON_KEY).
// As referências precisam ser literais para o Next.js embutir os valores.
const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE_SUPABASE =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function lerConfigSupabase(): { url: string; chave: string } {
  if (!URL_SUPABASE || !CHAVE_SUPABASE) {
    throw new Error(
      "Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY (ou NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) na Vercel.",
    );
  }
  return { url: URL_SUPABASE, chave: CHAVE_SUPABASE };
}

// Tipo explícito dos cookies que o Supabase pede para gravar.
export type CookieParaGravar = {
  name: string;
  value: string;
  options: CookieOptions;
};

// Cabeçalhos anti-cache enviados junto com os cookies (versões recentes do @supabase/ssr).
export type CabecalhosSessao = Record<string, string>;
