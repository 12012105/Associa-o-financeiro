import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  lerConfigSupabase,
  type CabecalhosSessao,
  type CookieParaGravar,
} from "@/lib/supabase/config";
import { COOKIE_USO, LIMITE_SEM_USO } from "@/lib/uso";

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
  const paginaPublica = ["/login", "/cadastro", "/esqueci-senha", "/nova-senha", "/confirmar", "/privacidade", "/acesso-rapido"].includes(caminho);

  const redirecionar = (destino: string, busca = "") => {
    const alvo = request.nextUrl.clone();
    alvo.pathname = destino;
    alvo.search = busca;
    const r = NextResponse.redirect(alvo);
    // Mantém cookies de sessão renovados e cabeçalhos anti-cache.
    resposta.cookies.getAll().forEach((c) => r.cookies.set(c));
    CABECALHOS_ANTICACHE.forEach((nome) => {
      const valor = resposta.headers.get(nome);
      if (valor) r.headers.set(nome, valor);
    });
    return r;
  };

  // Equipe: 30 minutos sem uso encerram o acesso. A marca só existe para quem vê o financeiro (ver Inatividade.tsx).
  const uso = Number(request.cookies.get(COOKIE_USO)?.value ?? 0);
  const naoAutorizado = () => {
    const r = NextResponse.json({ erro: "acesso encerrado" }, { status: 401 });
    resposta.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };
  if (!user && uso) resposta.cookies.delete(COOKIE_USO);
  if (user && uso && Date.now() - uso > LIMITE_SEM_USO && (!paginaPublica || caminho === "/login" || caminho === "/acesso-rapido")) {
    await supabase.auth.signOut({ scope: "local" });
    resposta.cookies.delete(COOKIE_USO);
    return caminho === "/api/uso" ? naoAutorizado() : redirecionar("/login", "?motivo=tempo");
  }
  if (!user && caminho === "/api/uso") return naoAutorizado();
  if (user && caminho !== "/api/sair" && (caminho === "/api/uso" ? request.method === "POST" : uso > 0)) {
    resposta.cookies.set(COOKIE_USO, String(Date.now()), { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: 400 * 86400 });
  }

  if (!user && !paginaPublica) return redirecionar("/login");
  if (user && (caminho === "/login" || caminho === "/acesso-rapido")) return redirecionar("/painel");

  return resposta;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|sem-conexao.html|api/versao|api/tela|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
