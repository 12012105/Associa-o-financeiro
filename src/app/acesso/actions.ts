"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { emailValido, erroSenha, SENHA_MINIMA_EQUIPE } from "@/lib/cadastro";
import { passarBarreiras } from "@/lib/servidor/barreiras";
import { enviarConfirmacao, enviarRecuperacao } from "@/lib/servidor/emails";
import { clienteAvulso } from "@/lib/servidor/segredos";
import { createClient } from "@/lib/supabase/server";

export type EstadoLink = { erro?: string; enviado?: boolean; tentativa: number };
export type EstadoToken = { erro?: string; vencido?: boolean; pronto?: boolean; igual?: boolean; equipe?: boolean };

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

// O Supabase só aceita o link uma vez, e só depois disso diz se a senha é repetida ou fraca. Para a pessoa poder
// corrigir na mesma tela, a autorização do link fica guardada por 30 minutos, só neste aparelho e só nesta página.
const COOKIE_LINK = "link_senha";
const marcaDoLink = (token: string) => createHash("sha256").update(token).digest("hex");
// Fora de https só nos testes locais; no site é sempre "secure".
const opcoesLink = async () => ({ httpOnly: true, sameSite: "strict", secure: (await headers()).get("x-forwarded-proto") !== "http", path: "/nova-senha" }) as const;

async function abrirLinkDeSenha(token: string) {
  const s = clienteAvulso();
  const jarro = await cookies();
  try {
    const g = JSON.parse(jarro.get(COOKIE_LINK)?.value ?? "null") as { m: string; a: string; r: string } | null;
    if (g && g.m === marcaDoLink(token)) {
      const { error } = await s.auth.setSession({ access_token: g.a, refresh_token: g.r });
      if (!error) return s;
    }
  } catch {
    // guardado inválido: segue pelo link
  }
  const { data, error } = await s.auth.verifyOtp({ token_hash: token, type: "recovery" });
  if (error || !data.session) return null;
  const guardar = { m: marcaDoLink(token), a: data.session.access_token, r: data.session.refresh_token };
  jarro.set(COOKIE_LINK, JSON.stringify(guardar), { ...(await opcoesLink()), maxAge: 30 * 60 });
  return s;
}

export async function salvarNovaSenha(_anterior: EstadoToken, fd: FormData): Promise<EstadoToken> {
  const senha = String(fd.get("senha") ?? "");
  const ruim = erroSenha(senha, String(fd.get("senha2") ?? ""));
  if (ruim) return { erro: ruim }; // antes de gastar o link
  const token = lerToken(fd);
  const s = token ? await abrirLinkDeSenha(token) : null;
  if (!s) return { vencido: true };
  // Só agora se sabe de quem é o link. Quem é da equipe precisa da senha maior.
  const { data: u } = await s.auth.getUser();
  const perfil = await s.from("profiles").select("role").eq("id", u.user?.id ?? "").maybeSingle();
  if (!u.user || perfil.error) return { erro: "Não foi possível trocar a senha agora. Tente de novo." };
  const equipe = !!perfil.data && perfil.data.role !== "associado";
  const curta = equipe ? erroSenha(senha, senha, SENHA_MINIMA_EQUIPE) : null;
  if (curta) return { equipe, erro: `Para a equipe da associação: ${curta.charAt(0).toLowerCase()}${curta.slice(1)}` };
  const troca = await s.auth.updateUser({ password: senha });
  if (troca.error) {
    if (troca.error.code === "same_password") return { equipe, igual: true, erro: "Essa já é a sua senha atual. Escolha uma diferente." };
    if (troca.error.code === "weak_password") return { equipe, erro: "Essa senha é fraca ou já vazou em outros sites. Escolha outra." };
    console.error("senha: troca", troca.error.code ?? "sem código");
    return { equipe, erro: "Não foi possível trocar a senha agora. Tente de novo." };
  }
  (await cookies()).set(COOKIE_LINK, "", { ...(await opcoesLink()), maxAge: 0 });
  await s.rpc("registrar_evento_auditoria", { p_acao: "SENHA_REDEFINIDA" });
  await s.auth.signOut({ scope: "global" }); // encerra acessos abertos com a senha antiga
  await encerrarAcessoDoAparelho();
  redirect("/login?ok=senha");
}
