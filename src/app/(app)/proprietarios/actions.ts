"use server";

import { executar, texto } from "@/lib/acao";

export async function cadastrarProprietario(fd: FormData) {
  return executar(fd, "/proprietarios", "Proprietário cadastrado.", (s) =>
    s.rpc("cadastrar_proprietario", { p_nome: texto(fd, "nome"), p_email: texto(fd, "email") || null, p_phone: texto(fd, "telefone") || null }),
  );
}

export async function corrigirProprietario(fd: FormData) {
  return executar(fd, "/proprietarios", "Dados corrigidos.", (s) =>
    s.rpc("corrigir_proprietario", {
      p_owner: texto(fd, "owner"),
      p_nome: texto(fd, "nome"),
      p_email: texto(fd, "email"),
      p_phone: texto(fd, "telefone"),
      p_justificativa: texto(fd, "justificativa"),
    }),
  );
}

export async function alterarAcesso(fd: FormData) {
  return executar(fd, "/proprietarios", "Acesso ao portal atualizado.", (s) =>
    s.rpc("alterar_acesso_portal", {
      p_owner: texto(fd, "owner"),
      p_status: texto(fd, "status"),
      p_justificativa: texto(fd, "justificativa"),
      p_profile: null,
    }),
  );
}
