"use server";

import { redirect } from "next/navigation";
import { emailValido, erroSenha } from "@/lib/cadastro";
import { passarBarreiras } from "@/lib/servidor/barreiras";
import { enviarConfirmacao, enviarRecuperacao } from "@/lib/servidor/emails";
import { clienteAvulso } from "@/lib/servidor/segredos";
import { createClient } from "@/lib/supabase/server";

export type EstadoLink = { erro?: string; enviado?: boolean; tentativa: number };
export type EstadoToken = { erro?: string; vencido?: boolean; pronto?: boolean };

async function pedirLink(anterior: EstadoLink, fd: FormData, enviar: (email: string) => Promise<void>): Promise<EstadoLink> {
  const tentativa = anterior.tentativa + 1;
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!emailValido(email)) return { erro: "Informe um e-mail válido.", tentativa };
  const barrado = await passarBarreiras(fd, "link");
  if (barrado) return { erro: barrado, tentativa };
  await enviar(email); // resposta igual, exista ou não o cadastro
  return { enviado: true, tentativa };
}

export async function pedirRecuperacao(anterior: EstadoLink, fd: FormData) {
  return pedirLink(anterior, fd, enviarRecuperacao);
}

export async function pedirConfirmacao(anterior: EstadoLink, fd: FormData) {
  return pedirLink(anterior, fd, enviarConfirmacao);
}

// Depois de confirmar o e-mail ou trocar a senha, ninguém pode cair no acesso de outra pessoa que ficou
// aberto neste aparelho. Encerra só aqui: os outros aparelhos dessa pessoa continuam como estavam.
async function encerrarAcessoDoAparelho() {
  const s = await createClient();
  const { data } = await s.auth.getUser();
  if (!data.user) return;
  await s.rpc("registrar_evento_auditoria", { p_acao: "LOGOUT" });
  await s.auth.signOut({ scope: "local" });
}

function lerToken(fd: FormData): string | null {
  const t = String(fd.get("token") ?? "");
  return /^[A-Za-z0-9_-]{20,200}$/.test(t) ? t : null;
}

// O link só é usado quando a pessoa clica no botão: programas que "abrem" o e-mail sozinhos não o gastam.
export async function confirmarEmail(_anterior: EstadoToken, fd: FormData): Promise<EstadoToken> {
  const token = lerToken(fd);
  if (!token) return { vencido: true };
  const s = clienteAvulso();
  const { error } = await s.auth.verifyOtp({ token_hash: token, type: "email" });
  if (error) return { vencido: true };
  await s.rpc("registrar_evento_auditoria", { p_acao: "EMAIL_CONFIRMADO" });
  await s.auth.signOut();
  await encerrarAcessoDoAparelho();
  return { pronto: true };
}

export async function salvarNovaSenha(_anterior: EstadoToken, fd: FormData): Promise<EstadoToken> {
  const senha = String(fd.get("senha") ?? "");
  const ruim = erroSenha(senha, String(fd.get("senha2") ?? ""));
  if (ruim) return { erro: ruim }; // antes de gastar o link
  const token = lerToken(fd);
  if (!token) return { vencido: true };
  const s = clienteAvulso();
  const { error } = await s.auth.verifyOtp({ token_hash: token, type: "recovery" });
  if (error) return { vencido: true };
  const troca = await s.auth.updateUser({ password: senha });
  if (troca.error) {
    await s.auth.signOut();
    if (troca.error.code === "same_password") return { vencido: true, erro: "A senha nova precisa ser diferente da atual." };
    if (troca.error.code === "weak_password") return { vencido: true, erro: "Essa senha é fraca ou já vazou em outros sites. Escolha outra." };
    console.error("senha: troca", troca.error.code ?? "sem código");
    return { vencido: true, erro: "Não foi possível trocar a senha." };
  }
  await s.rpc("registrar_evento_auditoria", { p_acao: "SENHA_REDEFINIDA" });
  await s.auth.signOut({ scope: "global" }); // encerra acessos abertos com a senha antiga
  await encerrarAcessoDoAparelho();
  redirect("/login?ok=senha");
}
