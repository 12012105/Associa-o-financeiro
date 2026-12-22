"use server";

import { executar, texto } from "@/lib/acao";

export async function aprovar(fd: FormData) {
  return executar(fd, "/solicitacoes", "Solicitação aprovada.", (s) =>
    s.rpc("aprovar_solicitacao", {
      p_solicitacao: texto(fd, "id"),
      p_owner: texto(fd, "owner"),
      p_justificativa: texto(fd, "justificativa"),
      p_validacao_identidade: fd.get("identidade") === "on",
    }),
  );
}

export async function rejeitar(fd: FormData) {
  return executar(fd, "/solicitacoes", "Solicitação rejeitada.", (s) =>
    s.rpc("rejeitar_solicitacao", { p_solicitacao: texto(fd, "id"), p_motivo: texto(fd, "motivo") }),
  );
}

export async function reabrir(fd: FormData) {
  return executar(fd, "/solicitacoes", "Solicitação reaberta.", (s) =>
    s.rpc("reabrir_solicitacao", { p_solicitacao: texto(fd, "id"), p_justificativa: texto(fd, "justificativa") }),
  );
}
