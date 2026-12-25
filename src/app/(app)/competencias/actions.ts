"use server";

import { executar, texto } from "@/lib/acao";

export async function abrirCompetencia(fd: FormData) {
  const mes = texto(fd, "mes");
  return executar(fd, "/competencias", "Competência aberta. O leitor já pode lançar as leituras.", (s) =>
    s.rpc("abrir_competencia", { p_ref: /^\d{4}-\d{2}$/.test(mes) ? `${mes}-01` : mes }),
  );
}

export async function fecharCompetencia(fd: FormData) {
  return executar(fd, "/competencias", "Competência fechada e cobranças geradas.", (s) =>
    s.rpc("fechar_competencia", { p_comp: texto(fd, "competencia"), p_aceitar_pendencias: fd.get("aceitar") === "on", p_refazer: fd.getAll("refazer").map(String) }),
  );
}

export async function reabrirCompetencia(fd: FormData) {
  return executar(fd, "/competencias", "Mês reaberto. Corrija o que for preciso e feche de novo.", (s) =>
    s.rpc("reabrir_competencia", { p_comp: texto(fd, "competencia"), p_justificativa: texto(fd, "justificativa") }),
  );
}
