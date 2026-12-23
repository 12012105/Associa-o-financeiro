"use server";

import { headers } from "next/headers";
import { lerCadastro } from "@/lib/cadastro";
import { clienteServidor, hmacCpf, hmacIp, VERSAO_CHAVE_CPF } from "@/lib/servidor/segredos";
import { verificarTurnstile } from "@/lib/servidor/turnstile";

export type EstadoCadastro = { erro?: string; enviado?: boolean; tentativa: number };

const INDISPONIVEL = "O cadastro está temporariamente indisponível. Tente mais tarde ou fale com a administração.";

// Cria o usuário (inativo, sem acesso a nada) e a solicitação pendente. Só o administrador libera.
// Regras: nunca registrar CPF, senha ou e-mail em log; nunca revelar se um CPF ou e-mail já existe.
export async function solicitarCadastro(anterior: EstadoCadastro, fd: FormData): Promise<EstadoCadastro> {
  const tentativa = anterior.tentativa + 1;
  const falha = (erro: string): EstadoCadastro => ({ erro, tentativa });

  const { dados, erro } = lerCadastro(fd);
  if (!dados) return falha(erro ?? "Confira os dados.");

  const servidor = clienteServidor();
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "desconhecido";
  const ipHash = hmacIp(ip);
  const cpfHash = hmacCpf(dados.cpf);
  if (!servidor || !ipHash || !cpfHash) {
    console.error("cadastro: variáveis de servidor ausentes");
    return falha(INDISPONIVEL);
  }

  if (!(await verificarTurnstile(String(fd.get("cf-turnstile-response") ?? ""), ip)))
    return falha("Não foi possível confirmar que você não é um robô. Tente de novo.");

  const limite = await servidor.rpc("permitir_tentativa_cadastro", { p_ip_hash: ipHash });
  if (limite.error) {
    console.error("cadastro: limite", limite.error.code);
    return falha(INDISPONIVEL);
  }
  if (limite.data !== true) return falha("Muitas tentativas em pouco tempo. Aguarde uma hora e tente de novo.");

  const novo = await servidor.auth.admin.createUser({ email: dados.email, password: dados.senha, email_confirm: true });
  if (novo.error || !novo.data.user) {
    // E-mail já usado: mesma resposta do sucesso, para não revelar quem tem cadastro.
    if (novo.error?.code === "email_exists") return { enviado: true, tentativa };
    if (novo.error?.code === "weak_password") return falha("Essa senha é fraca ou já vazou em outros sites. Escolha outra.");
    console.error("cadastro: usuário", novo.error?.code ?? "sem código");
    return falha(INDISPONIVEL);
  }

  const { error } = await servidor.rpc("criar_solicitacao_acesso", {
    p_user_id: novo.data.user.id,
    p_full_name: dados.nome,
    p_email: dados.email,
    p_phone: dados.telefone,
    p_cpf_hmacs: { [String(VERSAO_CHAVE_CPF)]: cpfHash },
    p_cpf_key_version: VERSAO_CHAVE_CPF,
    p_cpf_last4: dados.cpf.slice(-4),
    p_lot_code: dados.terreno,
  });
  if (error) {
    // Sem solicitação, o usuário recém-criado não serve para nada: desfaz.
    const apagar = await servidor.auth.admin.deleteUser(novo.data.user.id);
    if (apagar.error) console.error("cadastro: limpeza", apagar.error.code ?? "sem código");
    if (error.code === "23505") return { enviado: true, tentativa }; // CPF com solicitação em aberto
    console.error("cadastro: solicitação", error.code);
    return falha(INDISPONIVEL);
  }
  return { enviado: true, tentativa };
}
