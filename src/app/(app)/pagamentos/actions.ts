"use server";

import { executar, texto } from "@/lib/acao";

export async function conferir(fd: FormData) {
  const confirmar = texto(fd, "decisao") === "confirmar";
  return executar(fd, "/pagamentos", confirmar ? "Pagamento confirmado. Cobrança quitada." : "Informe rejeitado. A cobrança continua em aberto.", (s) =>
    s.rpc("conferir_pagamento", { p_informe: texto(fd, "informe"), p_confirmar: confirmar, p_motivo: texto(fd, "motivo") }),
  );
}

export async function registrar(fd: FormData) {
  return executar(fd, "/pagamentos", "Pagamento registrado. Cobrança quitada.", (s) =>
    s.rpc("registrar_pagamento_tesoureiro", { p_cobranca: texto(fd, "cobranca"), p_justificativa: texto(fd, "justificativa") }),
  );
}

export async function desfazer(fd: FormData) {
  return executar(fd, "/pagamentos", "Confirmação desfeita. A cobrança voltou a ficar em aberto.", (s) =>
    s.rpc("desfazer_confirmacao", { p_informe: texto(fd, "informe"), p_justificativa: texto(fd, "justificativa") }),
  );
}
