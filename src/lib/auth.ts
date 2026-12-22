import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PAPEIS, type Papel } from "@/lib/papeis";

export type Perfil = {
  id: string;
  email: string;
  full_name: string | null;
  role: Papel;
  active: boolean;
};

// Usa getUser() (valida o token no Supabase), nunca apenas o cookie.
export const getUsuarioAtual = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, active")
    .eq("id", user.id)
    .maybeSingle();
  if (!data) return null;

  return { perfil: data as unknown as Perfil };
});

// Toda página protegida deve chamar exigirUsuario() ou exigirPapel().
// Layouts não são reexecutados a cada navegação, então a checagem
// precisa estar também em cada página.
export async function exigirUsuario() {
  const atual = await getUsuarioAtual();
  if (!atual || !atual.perfil.active || !(PAPEIS as readonly string[]).includes(atual.perfil.role)) {
    redirect("/api/sair?motivo=inativo");
  }
  return atual;
}

export async function exigirPapel(papeis: readonly Papel[]) {
  const atual = await exigirUsuario();
  if (!papeis.includes(atual.perfil.role)) {
    redirect(atual.perfil.role === "associado" ? "/portal" : "/painel?aviso=sem-permissao");
  }
  return atual;
}
