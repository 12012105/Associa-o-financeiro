"use server";

import { exigirPapel } from "@/lib/auth";
import { NOMES_CAMPOS, type Mensagem } from "@/lib/planilha";
import { createClient } from "@/lib/supabase/server";

export type Resumo = {
  terrenos: number; proprietarios_novos: number; proprietarios_existentes: number; vinculos: number;
  contribuintes: number; hidrometros: number; medidores_energia: number; sem_proprietario: number;
  sem_data: number; contribuintes_sem_mes: number;
};
export type Resultado = { gravado: boolean; erros: Mensagem[]; avisos: Mensagem[]; resumo: Resumo };

// O banco confere tudo de novo na gravação e grava tudo ou nada.
export async function importar(entrada: unknown, gravar: boolean, justificativa: string): Promise<{ res?: Resultado; erro?: string }> {
  await exigirPapel(["admin"]);
  if (!Array.isArray(entrada) || entrada.length > 500) return { erro: "A planilha tem mais de 500 linhas. Divida em partes." };
  const linhas = entrada.map((x: Record<string, unknown>) => ({
    linha: Number(x?.linha) || 0,
    ...Object.fromEntries(NOMES_CAMPOS.map((c) => [c, String(x?.[c] ?? "").slice(0, 300)])),
  }));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("importar_cadastros", {
    p_linhas: linhas,
    p_gravar: gravar === true,
    p_justificativa: String(justificativa ?? "").slice(0, 500),
  });
  if (error) {
    // P0001 = mensagem escrita por nós no banco; o resto não é para o usuário.
    if (error.code === "P0001") return { erro: error.message };
    console.error("importar:", error.code || "sem código");
    return { erro: "Não foi possível processar a planilha. Nada foi gravado." };
  }
  return { res: data as Resultado };
}
