import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_USO } from "@/lib/uso";

async function encerrarSessao(request: NextRequest, registrar: boolean) {
  const supabase = await createClient();

  if (registrar) {
    await supabase.rpc("registrar_evento_auditoria", { p_acao: "LOGOUT" });
  }
  await supabase.auth.signOut();

  const destino = new URL("/login", request.url);
  if (request.nextUrl.searchParams.get("motivo") === "inativo") {
    destino.searchParams.set("erro", "inativo");
  }
  const r = NextResponse.redirect(destino, { status: 303 });
  r.cookies.delete(COOKIE_USO);
  return r;
}

// Botão "Sair" (formulário POST): registra a saída na auditoria.
export async function POST(request: NextRequest) {
  return encerrarSessao(request, true);
}

// Uso interno: usuário inativo ou sem perfil é desconectado.
export async function GET(request: NextRequest) {
  return encerrarSessao(request, false);
}
