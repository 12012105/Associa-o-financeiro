"use server";

import { lerCadastro } from "@/lib/cadastro";
import { INDISPONIVEL, passarBarreiras } from "@/lib/servidor/barreiras";
import { enviarConfirmacao } from "@/lib/servidor/emails";
import { clienteServidor, hmacCpf, VERSAO_CHAVE_CPF } from "@/lib/servidor/segredos";

export type EstadoCadastro = { erro?: string; enviado?: boolean; tentativa: number };

// Cria o usuário (inativo, sem acesso a nada) e a solicitação pendente, e envia o link de confirmação do e-mail.
// Só o administrador libera, e só depois do e-mail confirmado.
// Regras: nunca registrar CPF, senha ou e-mail em log; nunca revelar se um CPF ou e-mail já existe.
export async function solicitarCadastro(anterior: EstadoCadastro, fd: FormData): Promise<EstadoCadastro> {
  const tentativa = anterior.tentativa + 1;
  const falha = (erro: string): EstadoCadastro => ({ erro, tentativa });

  const { dados, erro } = lerCadastro(fd);
  if (!dados) return falha(erro ?? "Confira os dados.");

  const barrado = await passarBarreiras(fd, "cadastro");
  if (barrado) return falha(barrado);
  const servidor = clienteServidor();
  const cpfHash = hmacCpf(dados.cpf);
  if (!servidor || !cpfHash) return falha(INDISPONIVEL);

  const novo = await servidor.auth.admin.createUser({ email: dados.email, password: dados.senha, email_confirm: false });
  if (novo.error || !novo.data.user) {
    // E-mail já usado: mesma resposta do sucesso, para não revelar quem tem cadastro.
    // Se aquele e-mail ainda não foi confirmado, o Supabase manda um link novo; se já foi, não envia nada.
    if (novo.error?.code === "email_exists") {
      await enviarConfirmacao(dados.email);
      return { enviado: true, tentativa };
    }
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
  await enviarConfirmacao(dados.email); // se falhar, a pessoa pode pedir outro link em /confirmar
  return { enviado: true, tentativa };
}
