"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { destino, numeroFlex } from "@/lib/acao";
import { leituraAmbigua } from "@/lib/formato";

export async function salvarLeituras(fd: FormData) {
  const caminho = destino(fd, "/leituras");
  const competencia = String(fd.get("competencia") ?? "");
  const supabase = await createClient();
  let salvas = 0;
  const erros: string[] = [];
  for (const [chave, bruto] of fd.entries()) {
    if (!chave.startsWith("m_")) continue;
    const texto = String(bruto).trim();
    if (!texto) continue;
    const id = chave.slice(2);
    const rotulo = String(fd.get("l_" + id) ?? id);
    if (leituraAmbigua(texto)) {
      erros.push(`${rotulo}: digite sem ponto (ex.: 123456)`);
      continue;
    }
    const valor = numeroFlex(texto);
    if (!Number.isFinite(valor)) {
      erros.push(`${rotulo}: valor inválido`);
      continue;
    }
    const { data, error } = await supabase.rpc("lancar_leitura", { p_meter: id, p_comp: competencia, p_valor: valor });
    if (error) erros.push(`${rotulo}: ${error.message}`);
    else if (data !== "igual") salvas++;
  }
  if (erros.length) {
    const resumo = erros.join(" · ");
    redirect(`${caminho}?erro=${encodeURIComponent((salvas ? `${salvas} salva(s). ` : "") + resumo.slice(0, 300))}`);
  }
  redirect(`${caminho}?ok=${encodeURIComponent(salvas ? `${salvas} leitura(s) salva(s).` : "Nenhuma alteração.")}`);
}
