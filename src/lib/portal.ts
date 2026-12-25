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
  motivo_cancelamento: string | null;
  competencias: { ref: string; status: string } | null;
  pagamentos_informados: { id: string; status: string; owner_id: string | null; motivo_rejeicao: string | null; conferido_em: string | null }[];
};

// Mês reaberto pela administração: a cobrança pode mudar e o pagamento só é informado depois do novo fechamento.
export const emRevisao = (c: CobrancaPortal) => c.competencias?.status === "em_preparacao";

// Canceladas só entram no histórico (comCanceladas); nunca em dívidas, pendências ou totais.
export async function cobrancasDoDono(supabase: Awaited<ReturnType<typeof createClient>>, donoId: string, comCanceladas = false) {
  let consulta = supabase
    .from("cobrancas")
    .select("id, codigo_terreno, tipo, valor, vencimento, situacao, consumo, meses_cobertos, motivo_cancelamento, competencias(ref, status), pagamentos_informados(id, status, owner_id, motivo_rejeicao, conferido_em), cobranca_responsaveis!inner(owner_id)")
    .eq("cobranca_responsaveis.owner_id", donoId)
    .order("vencimento", { ascending: false })
    .limit(500);
  if (!comCanceladas) consulta = consulta.is("cancelada_em", null);
  const { data } = await consulta;
  return (data ?? []) as unknown as CobrancaPortal[];
}
