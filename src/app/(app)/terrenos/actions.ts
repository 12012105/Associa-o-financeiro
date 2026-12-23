"use server";

import { executar, texto } from "@/lib/acao";

export async function cadastrarTerreno(fd: FormData) {
  return executar(fd, "/terrenos", "Terreno cadastrado.", (s) =>
    s.rpc("cadastrar_terreno", { p_code: texto(fd, "codigo"), p_description: texto(fd, "descricao") }),
  );
}

function mes(v: string): string {
  return /^\d{4}-\d{2}$/.test(v) ? `${v}-01` : v;
}

export async function trocarProprietario(fd: FormData) {
  return executar(fd, "/terrenos", "Proprietário trocado. O histórico foi preservado.", (s) =>
    s.rpc("trocar_proprietario_terreno", {
      p_lot: texto(fd, "lot"),
      p_novo_owner: texto(fd, "owner"),
      p_data: texto(fd, "data"),
      p_justificativa: texto(fd, "justificativa"),
    }),
  );
}

export async function adicionarProprietario(fd: FormData) {
  return executar(fd, "/terrenos", "Proprietário adicionado ao terreno.", (s) =>
    s.rpc("adicionar_proprietario_terreno", {
      p_lot: texto(fd, "lot"),
      p_owner: texto(fd, "owner"),
      p_data: texto(fd, "data"),
      p_justificativa: texto(fd, "justificativa"),
    }),
  );
}

export async function removerProprietario(fd: FormData) {
  return executar(fd, "/terrenos", "Proprietário removido do terreno (histórico preservado).", (s) =>
    s.rpc("remover_coproprietario", {
      p_lot: texto(fd, "lot"),
      p_owner: texto(fd, "owner"),
      p_data: texto(fd, "data"),
      p_justificativa: texto(fd, "justificativa"),
    }),
  );
}

export async function marcarContribuinte(fd: FormData) {
  return executar(fd, "/terrenos", "Terreno marcado como contribuinte.", (s) =>
    s.rpc("marcar_contribuinte", {
      p_lot: texto(fd, "lot"),
      p_comp_inicio: mes(texto(fd, "competencia")),
      p_justificativa: texto(fd, "justificativa"),
    }),
  );
}

export async function marcarContribuintes(fd: FormData) {
  const lotes = fd.getAll("lot").map(String);
  fd.set("voltar", "/terrenos/contribuintes");
  return executar(fd, "/terrenos/contribuintes", `${lotes.length} terreno(s) marcados como contribuintes.`, (s) =>
    s.rpc("marcar_contribuintes", { p_lots: lotes, p_comp_inicio: mes(texto(fd, "competencia")), p_justificativa: texto(fd, "justificativa") }),
  );
}

export async function encerrarContribuinte(fd: FormData) {
  return executar(fd, "/terrenos", "Período de contribuinte encerrado.", (s) =>
    s.rpc("encerrar_contribuinte", {
      p_lot: texto(fd, "lot"),
      p_comp_fim: mes(texto(fd, "competencia")),
      p_justificativa: texto(fd, "justificativa"),
    }),
  );
}

export async function cadastrarMedidor(fd: FormData) {
  return executar(fd, "/terrenos", "Medidor cadastrado.", (s) =>
    s.rpc("cadastrar_medidor", {
      p_lot: texto(fd, "lot"),
      p_tipo: texto(fd, "tipo"),
      p_identificacao: texto(fd, "identificacao"),
    }),
  );
}

export async function inativarMedidor(fd: FormData) {
  return executar(fd, "/terrenos", "Medidor inativado.", (s) =>
    s.rpc("inativar_medidor", { p_meter: texto(fd, "meter"), p_justificativa: texto(fd, "justificativa") }),
  );
}
