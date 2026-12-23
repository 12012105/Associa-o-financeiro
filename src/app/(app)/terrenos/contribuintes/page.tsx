import Link from "next/link";
import { exigirPapel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Retorno } from "@/components/ui";
import { hojeISO, proximoMes, rotulo } from "@/lib/formato";
import { compararCodigos } from "@/lib/terrenos";
import { Marcar, type Opcao } from "./Marcar";

type Linha = {
  id: string; code: string;
  lot_owners: { valid_to: string | null; owners: { full_name: string } | null }[];
  lot_contribuinte: { comp_fim: string | null }[];
  meters: { tipo: string; active: boolean }[];
};

export default async function Contribuintes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirPapel(["admin"]);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const [lotes, planilha] = await Promise.all([
    supabase.from("lots").select("id, code, lot_owners(valid_to, owners(full_name)), lot_contribuinte(comp_fim), meters(tipo, active)").eq("active", true),
    supabase.rpc("contribuintes_da_planilha"),
  ]);
  const marcados = new Set((planilha.data ?? []) as string[]);
  const opcoes: Opcao[] = ((lotes.data ?? []) as unknown as Linha[])
    .filter((l) => !l.lot_contribuinte.some((c) => !c.comp_fim))
    .sort((a, b) => compararCodigos(a.code, b.code))
    .map((l) => ({
      id: l.id, codigo: l.code, daPlanilha: marcados.has(l.id),
      nome: l.lot_owners.filter((o) => !o.valid_to).map((o) => o.owners?.full_name).filter(Boolean).join(", ") || "sem proprietário",
      medidores: l.meters.filter((m) => m.active).map((m) => rotulo(m.tipo)).join(" e "),
    }));

  return (
    <div>
      <Cabecalho titulo="Marcar contribuintes" subtitulo="Terreno contribuinte recebe a mensalidade todo mês, a partir do mês informado." acao={<Link href="/terrenos" className="btn sm sec">Voltar</Link>} />
      <Retorno ok={ok} erro={erro} />
      {lotes.error || planilha.error ? <Aviso tipo="bad">Não foi possível carregar os terrenos.</Aviso>
        : opcoes.length ? <Marcar opcoes={opcoes} sugestao={proximoMes(hojeISO().slice(0, 7) + "-01").slice(0, 7)} />
        : <Aviso>Todos os terrenos ativos já são contribuintes.</Aviso>}
    </div>
  );
}
