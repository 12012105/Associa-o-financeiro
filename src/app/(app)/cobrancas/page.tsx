import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, SituacaoCobranca, Tabela } from "@/components/ui";
import { brl, dataBR, hojeISO, mesCurto, numero, rotulo, somar } from "@/lib/formato";

type Linha = {
  id: string; codigo_terreno: string; tipo: string; valor: string; vencimento: string; situacao: string;
  consumo: string | null; meses_cobertos: number; competencia_id: string;
  competencias: { ref: string } | null;
  cobranca_responsaveis: { owners: { full_name: string } | null }[];
};

export default async function Cobrancas({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; tipo?: string; s?: string; q?: string }>;
}) {
  await exigirPapel(PAPEIS_EQUIPE);
  const { c = "", tipo = "", s = "", q = "" } = await searchParams;
  const supabase = await createClient();
  const { data: comps } = await supabase.from("competencias").select("id, ref").order("ref", { ascending: false });
  const competencias = (comps ?? []) as unknown as { id: string; ref: string }[];

  let consulta = supabase
    .from("cobrancas")
    .select("id, codigo_terreno, tipo, valor, vencimento, situacao, consumo, meses_cobertos, competencia_id, competencias(ref), cobranca_responsaveis(owners(full_name))")
    .order("vencimento", { ascending: false })
    .order("codigo_terreno")
    .limit(600);
  if (c) consulta = consulta.eq("competencia_id", c);
  if (tipo) consulta = consulta.eq("tipo", tipo);
  if (s === "aberta" || s === "aguardando" || s === "quitada") consulta = consulta.eq("situacao", s);
  if (s === "vencida") consulta = consulta.eq("situacao", "aberta").lt("vencimento", hojeISO());
  if (q) consulta = consulta.ilike("codigo_terreno", `%${q}%`);
  const { data, error } = await consulta;
  const itens = (data ?? []) as unknown as Linha[];

  return (
    <div>
      <Cabecalho titulo="Cobranças" subtitulo="Mensalidade, água e energia: cada cobrança é independente e é confirmada individualmente." />
      {error ? <Aviso tipo="bad">Não foi possível carregar as cobranças.</Aviso> : null}
      <form method="get" className="tools">
        <select name="c" defaultValue={c} aria-label="Competência">
          <option value="">Todas as competências</option>
          {competencias.map((x) => <option key={x.id} value={x.id}>{mesCurto(x.ref)}</option>)}
        </select>
        <select name="tipo" defaultValue={tipo} aria-label="Tipo">
          <option value="">Todos os tipos</option>
          <option value="mensalidade">Mensalidade</option>
          <option value="agua">Água</option>
          <option value="energia">Energia</option>
        </select>
        <select name="s" defaultValue={s} aria-label="Situação">
          <option value="">Todas as situações</option>
          <option value="aberta">Em aberto</option>
          <option value="vencida">Vencida</option>
          <option value="aguardando">Aguardando conferência</option>
          <option value="quitada">Quitada</option>
        </select>
        <input name="q" defaultValue={q} placeholder="Terreno" aria-label="Buscar terreno" />
        <button type="submit" className="btn sm">Filtrar</button>
      </form>
      <Tabela
        colunas={[
          { titulo: "Mês" },
          { titulo: "Terreno" },
          { titulo: "Item" },
          { titulo: "Proprietário(s)", ocultarNoCelular: true },
          { titulo: "Vence", ocultarNoCelular: true },
          { titulo: "Valor", direita: true },
          { titulo: "Situação" },
        ]}
        linhas={itens.map((x) => [
          mesCurto(x.competencias?.ref),
          <b key="t">{x.codigo_terreno}</b>,
          <span key="i">
            {rotulo(x.tipo)}
            {x.consumo !== null ? (
              <span className="mute">
                {" "}· {numero(x.consumo)} {x.tipo === "agua" ? "L" : "kWh"}
                {x.meses_cobertos > 1 ? ` (${x.meses_cobertos} meses)` : ""}
              </span>
            ) : null}
          </span>,
          x.cobranca_responsaveis.map((r) => r.owners?.full_name).filter(Boolean).join(", ") || "—",
          dataBR(x.vencimento),
          brl(x.valor),
          <SituacaoCobranca key="s" situacao={x.situacao} vencimento={x.vencimento} />,
        ])}
        vazio="Nenhuma cobrança encontrada."
      />
      <p className="total" style={{ marginTop: 8 }}>
        {itens.length} cobrança(s) · total {brl(somar(itens.map((x) => x.valor)))}
      </p>
    </div>
  );
}
