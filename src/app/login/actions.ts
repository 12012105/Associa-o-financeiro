"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EstadoLogin = { erro?: string; semConfirmar?: boolean };

export async function entrar(
  _anterior: EstadoLogin,
  formData: FormData,
): Promise<EstadoLogin> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");

  if (!email || !senha) {
    return { erro: "Informe o e-mail e a senha." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });

  // O Supabase só responde isto depois de conferir a senha, então não revela nada a estranhos.
  if (error?.code === "email_not_confirmed") {
    return { erro: "Confirme seu e-mail pelo link que enviamos antes de entrar.", semConfirmar: true };
  }

  // Mensagem genérica: não revela se o e-mail existe.
  if (error || !data.user) {
    return { erro: "E-mail ou senha incorretos." };
  }

  const { data: linha } = await supabase
    .from("profiles")
    .select("active")
    .eq("id", data.user.id)
    .maybeSingle();
  const perfil = linha as unknown as { active: boolean } | null;

  if (!perfil || !perfil.active) {
    await supabase.auth.signOut();
    return {
      erro: "Seu acesso está inativo ou não foi liberado. Fale com o administrador.",
    };
  }

  await supabase.rpc("registrar_evento_auditoria", { p_acao: "LOGIN" });

  redirect("/painel");
}
