"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { exigirPapel } from "@/lib/auth";
import { executar, texto } from "@/lib/acao";
import { ambienteDeTestes, ENDERECO_OFICIAL } from "@/lib/ambiente";
import { emailValido } from "@/lib/cadastro";
import { clienteServidor } from "@/lib/servidor/segredos";
import { createClient } from "@/lib/supabase/server";

const FUNCOES = ["treasurer", "auditor", "leitor", "admin"];
const SEM_CHAVE = "Falta configurar a chave do servidor na Vercel (SUPABASE_SERVICE_ROLE_KEY).";
export type EstadoLinkEquipe = { erro?: string; link?: string; nome?: string; valores?: { nome: string; email: string; funcao: string; justificativa: string } };

export async function alterarUsuario(fd: FormData) {
  return executar(fd, "/usuarios", "Usuário atualizado.", (s) =>
    s.rpc("alterar_perfil_usuario", {
      p_user: texto(fd, "user"),
      p_role: texto(fd, "role"),
      p_active: texto(fd, "ativo") === "sim",
      p_justificativa: texto(fd, "justificativa"),
    }),
  );
}

// O link vale como uma senha: aparece só para o administrador que pediu e nunca vai para log ou banco.
async function gerarLink(servidor: NonNullable<ReturnType<typeof clienteServidor>>, email: string): Promise<string | null> {
  const { data, error } = await servidor.auth.admin.generateLink({ type: "recovery", email });
  const token = data?.properties?.hashed_token;
  if (error || !token) {
    console.error("equipe: link", error?.code ?? "sem código");
    return null;
  }
  const h = await headers();
  const base = ambienteDeTestes() ? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}` : ENDERECO_OFICIAL;
  return `${base}/nova-senha?token_hash=${encodeURIComponent(token)}&type=recovery&equipe=1`;
}

export async function criarUsuario(_anterior: EstadoLinkEquipe, fd: FormData): Promise<EstadoLinkEquipe> {
  await exigirPapel(["admin"]);
  const valores = {
    nome: texto(fd, "nome").replace(/\s+/g, " ").slice(0, 120), email: texto(fd, "email").toLowerCase(),
    funcao: texto(fd, "funcao"), justificativa: texto(fd, "justificativa").slice(0, 500),
  };
  const falha = (erro: string): EstadoLinkEquipe => ({ erro, valores });
  if (valores.nome.length < 3) return falha("Informe o nome completo.");
  if (!emailValido(valores.email)) return falha("Informe um e-mail válido.");
  if (!FUNCOES.includes(valores.funcao)) return falha("Escolha a função.");
  if (!valores.justificativa) return falha("Informe a justificativa.");
  const servidor = clienteServidor();
  if (!servidor) return falha(SEM_CHAVE);

  const novo = await servidor.auth.admin.createUser({ email: valores.email, email_confirm: true, user_metadata: { full_name: valores.nome } });
  if (novo.error || !novo.data.user) {
    if (novo.error?.code === "email_exists") return falha("Já existe um login com esse e-mail. Se for alguém da equipe, use a lista acima. Se for proprietário, use outro e-mail para a equipe.");
    console.error("equipe: criar", novo.error?.code ?? "sem código");
    return falha("Não foi possível criar o usuário. Nada foi gravado.");
  }
  // A conta nasce inativa. Quem ativa é a mesma função da tela, com a sessão do administrador, e fica na auditoria.
  const s = await createClient();
  const { error } = await s.rpc("alterar_perfil_usuario", { p_user: novo.data.user.id, p_role: valores.funcao, p_active: true, p_justificativa: valores.justificativa });
  if (error) {
    const apagar = await servidor.auth.admin.deleteUser(novo.data.user.id);
    console.error("equipe: função", error.code || "sem código", apagar.error ? "limpeza falhou" : "desfeito");
    return falha("Não foi possível definir a função. O usuário não foi criado.");
  }
  const link = await gerarLink(servidor, valores.email);
  revalidatePath("/usuarios");
  if (!link) return { erro: `${valores.nome} foi criado, mas o link falhou. Use "Gerar link de senha" na lista.` };
  return { link, nome: valores.nome };
}

export async function novoLinkSenha(_anterior: EstadoLinkEquipe, fd: FormData): Promise<EstadoLinkEquipe> {
  await exigirPapel(["admin"]);
  const servidor = clienteServidor();
  if (!servidor) return { erro: SEM_CHAVE };
  const s = await createClient();
  const { data: email, error } = await s.rpc("autorizar_link_senha", { p_user: texto(fd, "user"), p_justificativa: texto(fd, "justificativa") });
  if (error || !email) return { erro: error?.code === "P0001" ? error.message : "Não foi possível gerar o link." };
  const link = await gerarLink(servidor, String(email));
  return link ? { link, nome: texto(fd, "nome") } : { erro: "Não foi possível gerar o link." };
}
