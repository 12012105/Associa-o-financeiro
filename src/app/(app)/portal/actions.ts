"use server";

import { executar, texto } from "@/lib/acao";

export async function informarPagamento(fd: FormData) {
  return executar(fd, "/portal/cobrancas", "Pagamento informado. Aguarde a conferência do tesoureiro.", (s) =>
    s.rpc("informar_pagamento", { p_cobranca: texto(fd, "cobranca") }),
  );
}
