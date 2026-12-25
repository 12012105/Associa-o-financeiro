import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Retorno, SituacaoCobranca, Tabela } from "@/components/ui";
import { brl, dataBR, hojeISO, mesCurto, numero, rotulo, somar } from "@/lib/formato";
import { Cancelar } from "./Cancelar";

type Linha = {
  id: string; codigo_terreno: string; tipo: string; valor: string; vencimento: string; situacao: string;
  consumo: string | null; meses_cobertos: number; competencia_id: string;
  motivo_cancelamento: string | null;
  competencias: { ref: string; status: string } | null;
  cobranca_responsaveis: { owners: { full_name: string } | null }[];
};

export default async function Cobrancas({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; tipo?: string; s?: string; q?: string; ok?: string; erro?: string }>;
}) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { c = "", tipo = "", s = "", q = "", ok, erro } = await searchParams;
  const supabase = await createClient();
  const { data: comps } = await supabase.from("competencias").select("id, ref").order("ref", { ascending: false });
  const competencias = (comps ?? []) as unknown as { id: string; ref: string }[];

  let consulta = supabase
    .from("cobrancas")
    .select("id, codigo_terreno, tipo, valor, vencimento, situacao, consumo, meses_cobertos, competencia_id, motivo_cancelamento, competencias(ref, status), cobranca_responsaveis(owners(full_name))")
    .order("vencimento", { ascending: false })
    .order("codigo_terreno")
    .limit(600);
  consulta = s === "cancelada" ? consulta.not("cancelada_em", "is", null) : consulta.is("cancelada_em", null);
  if (c) consulta = consulta.eq("competencia_id", c);
  if (tipo) consulta = consulta.eq("tipo", tipo);
  if (s === "aberta" || s === "aguardando" || s === "quitada") consulta = consulta.eq("situacao", s);
  if (s === "vencida") consulta = consulta.eq("situacao", "aberta").lt("vencimento", hojeISO());
  if (q) consulta = consulta.ilike("codigo_terreno", `%${q}%`);
  const { data, error } = await consulta;
  const itens = (data ?? []) as unknown as Linha[];

  // Só cobrança em aberto pode ser cancelada; paga ou com informe passa antes por Pagamentos.
  const selecionavel = perfil.role === "admin" && s !== "cancelada" && itens.some((x) => x.situacao === "aberta");

  const tabela = (
    <Tabela
      colunas={[
        ...(selecionavel ? [{ titulo: "" }] : []),
        { titulo: "Mês" },
        { titulo: "Terreno" },
        { titulo: "Item" },
        { titulo: "Proprietário(s)", ocultarNoCelular: true },
        { titulo: "Vence", ocultarNoCelular: true },
        { titulo: "Valor", direita: true },
        { titulo: "Situação" },
      ]}
      linhas={itens.map((x) => [
        ...(selecionavel
          ? [x.situacao === "aberta" ? <input key="c" type="checkbox" style={{ width: 20, height: 20 }} name="cobranca" value={x.id} aria-label={`Escolher ${x.codigo_terreno} ${rotulo(x.tipo)} ${mesCurto(x.competencias?.ref)}`} /> : ""]
          : []),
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
        <span key="s">
          <SituacaoCobranca situacao={x.situacao} vencimento={x.vencimento} revisao={x.competencias?.status === "em_preparacao"} />
          {x.motivo_cancelamento ? <><br /><span className="mute">Motivo: {x.motivo_cancelamento}</span></> : null}
        </span>,
      ])}
      vazio="Nenhuma cobrança encontrada."
    />
  );

  return (
    <div>
      <Cabecalho titulo="Cobranças" subtitulo="Mensalidade, água e energia: cada cobrança é independente e é confirmada individualmente." />
      <Retorno ok={ok} erro={erro} />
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
          <option value="cancelada">Cancelada</option>
        </select>
        <input name="q" defaultValue={q} placeholder="Terreno" aria-label="Buscar terreno" />
        <button type="submit" className="btn sm">Filtrar</button>
      </form>
      {selecionavel ? <Cancelar>{tabela}</Cancelar> : tabela}
      <p className="total" style={{ marginTop: 8 }}>
        {itens.length} cobrança(s) · total {brl(somar(itens.map((x) => x.valor)))}
      </p>
    </div>
  );
}
