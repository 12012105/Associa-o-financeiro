import { redirect } from "next/navigation";
import { exigirUsuario, type Perfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type Dono = { id: string; full_name: string };

// Descobre de quem é o portal: o próprio proprietário, ou (equipe, somente leitura) o escolhido em "ver como".
export async function donoDoPortal(param?: string) {
  const { perfil } = await exigirUsuario();
  const supabase = await createClient();
  const somenteVer = perfil.role !== "associado";
  if (perfil.role === "leitor") redirect("/leituras");
  let dono: Dono | null = null;
  let opcoes: Dono[] = [];
  if (!somenteVer) {
    const { data } = await supabase.from("owners").select("id, full_name").eq("profile_id", perfil.id).maybeSingle();
    dono = (data as unknown as Dono) ?? null;
  } else {
    const { data } = await supabase.from("owners").select("id, full_name").eq("active", true).order("full_name");
    opcoes = (data ?? []) as unknown as Dono[];
    dono = opcoes.find((o) => o.id === param) ?? opcoes[0] ?? null;
  }
  return { perfil: perfil as Perfil, dono, opcoes, somenteVer, supabase };
}

export type CobrancaPortal = {
  id: string; codigo_terreno: string; tipo: string; valor: string; vencimento: string; situacao: string;
  consumo: string | null; meses_cobertos: number;
  competencias: { ref: string } | null;
  pagamentos_informados: { id: string; status: string; owner_id: string | null; motivo_rejeicao: string | null; conferido_em: string | null }[];
};

export async function cobrancasDoDono(supabase: Awaited<ReturnType<typeof createClient>>, donoId: string) {
  const { data } = await supabase
    .from("cobrancas")
    .select("id, codigo_terreno, tipo, valor, vencimento, situacao, consumo, meses_cobertos, competencias(ref), pagamentos_informados(id, status, owner_id, motivo_rejeicao, conferido_em), cobranca_responsaveis!inner(owner_id)")
    .eq("cobranca_responsaveis.owner_id", donoId)
    .order("vencimento", { ascending: false })
    .limit(500);
  return (data ?? []) as unknown as CobrancaPortal[];
}
