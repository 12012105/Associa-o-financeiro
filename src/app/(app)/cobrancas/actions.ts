"use server";

import { executar, texto } from "@/lib/acao";

export async function cancelarCobrancas(fd: FormData) {
  const ids = fd.getAll("cobranca").map(String);
  return executar(fd, "/cobrancas", `${ids.length} cobrança(s) cancelada(s). As leituras e os pagamentos continuam guardados.`, (s) =>
    s.rpc("cancelar_cobrancas", { p_cobrancas: ids, p_justificativa: texto(fd, "justificativa") }),
  );
}
