"use server";

import { executar, texto } from "@/lib/acao";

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
