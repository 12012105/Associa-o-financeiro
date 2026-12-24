import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  lerConfigSupabase,
  type CabecalhosSessao,
  type CookieParaGravar,
} from "@/lib/supabase/config";

const CABECALHOS_ANTICACHE = ["cache-control", "expires", "pragma"];

export async function middleware(request: NextRequest) {
  const { url, chave } = lerConfigSupabase();
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesParaGravar: CookieParaGravar[],
        cabecalhos?: CabecalhosSessao,
      ) {
        cookiesParaGravar.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        resposta = NextResponse.next({ request });
        cookiesParaGravar.forEach(({ name, value, options }) =>
          resposta.cookies.set(name, value, options),
        );
        if (cabecalhos) {
          Object.entries(cabecalhos).forEach(([nome, valor]) =>
            resposta.headers.set(nome, valor),
          );
        }
      },
    },
  });

  // Renova a sessão e valida o usuário no Supabase.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const caminho = request.nextUrl.pathname;
  const paginaPublica = ["/login", "/cadastro", "/esqueci-senha", "/nova-senha", "/confirmar", "/privacidade"].includes(caminho);

  const redirecionar = (destino: string) => {
    const alvo = request.nextUrl.clone();
    alvo.pathname = destino;
    alvo.search = "";
    const r = NextResponse.redirect(alvo);
    // Mantém cookies de sessão renovados e cabeçalhos anti-cache.
    resposta.cookies.getAll().forEach((c) => r.cookies.set(c));
    CABECALHOS_ANTICACHE.forEach((nome) => {
      const valor = resposta.headers.get(nome);
      if (valor) r.headers.set(nome, valor);
    });
    return r;
  };

  if (!user && !paginaPublica) return redirecionar("/login");
  if (user && caminho === "/login") return redirecionar("/painel");

  return resposta;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
