"use server";

import { executar, numeroFlex, texto } from "@/lib/acao";

export async function lancar(fd: FormData) {
  return executar(fd, "/despesas", "Despesa lançada. Aguarda a aprovação do administrador.", (s) =>
    s.rpc("lancar_despesa", {
      p_data: texto(fd, "data"),
      p_descricao: texto(fd, "descricao"),
      p_categoria: texto(fd, "categoria"),
      p_valor: numeroFlex(texto(fd, "valor")),
    }),
  );
}

export async function reenviar(fd: FormData) {
  return executar(fd, "/despesas", "Despesa corrigida e reenviada para aprovação.", (s) =>
    s.rpc("reenviar_despesa", {
      p_id: texto(fd, "id"),
      p_data: texto(fd, "data"),
      p_descricao: texto(fd, "descricao"),
      p_categoria: texto(fd, "categoria"),
      p_valor: numeroFlex(texto(fd, "valor")),
    }),
  );
}

export async function decidir(fd: FormData) {
  const aprovar = texto(fd, "decisao") === "aprovar";
  return executar(fd, "/despesas", aprovar ? "Despesa aprovada." : "Despesa rejeitada.", (s) =>
    s.rpc("decidir_despesa", { p_id: texto(fd, "id"), p_aprovar: aprovar, p_motivo: texto(fd, "motivo") }),
  );
}

export async function estornar(fd: FormData) {
  return executar(fd, "/despesas", "Despesa estornada.", (s) =>
    s.rpc("estornar_despesa", { p_id: texto(fd, "id"), p_justificativa: texto(fd, "justificativa") }),
  );
}

export async function salvarCategoria(fd: FormData) {
  return executar(fd, "/despesas", "Categoria salva.", (s) =>
    s.rpc("salvar_categoria", {
      p_id: texto(fd, "id") || null,
      p_nome: texto(fd, "nome"),
      p_ativa: texto(fd, "ativa") !== "nao",
    }),
  );
}
