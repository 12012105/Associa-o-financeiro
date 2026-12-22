"use server";

import { executar, numeroFlex, texto } from "@/lib/acao";

function mes(v: string): string {
  return /^\d{4}-\d{2}$/.test(v) ? `${v}-01` : v;
}

export async function definirParametros(fd: FormData) {
  return executar(fd, "/valores", "Valores salvos. Valem a partir da competência informada.", (s) =>
    s.rpc("definir_parametros", {
      p_vigencia: mes(texto(fd, "vigencia")),
      p_mensalidade: numeroFlex(texto(fd, "mensalidade")),
      p_franquia_valor: numeroFlex(texto(fd, "franquia_valor")),
      p_franquia_litros: numeroFlex(texto(fd, "franquia_litros")),
      p_adicional_valor: numeroFlex(texto(fd, "adicional_valor")),
      p_intervalo_litros: numeroFlex(texto(fd, "intervalo_litros")),
    }),
  );
}

export async function definirTarifa(fd: FormData) {
  return executar(fd, "/valores", "Tarifa de energia salva.", (s) =>
    s.rpc("definir_tarifa_energia", { p_vigencia: mes(texto(fd, "vigencia")), p_valor: numeroFlex(texto(fd, "valor")) }),
  );
}

export async function cadastrarFeriado(fd: FormData) {
  return executar(fd, "/valores", "Feriado salvo.", (s) =>
    s.rpc("cadastrar_feriado", { p_data: texto(fd, "data"), p_descricao: texto(fd, "descricao") }),
  );
}
