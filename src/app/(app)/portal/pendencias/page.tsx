import { Aviso, Cabecalho, Kpi, SituacaoCobranca, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancasDoDono, donoDoPortal, emRevisao } from "@/lib/portal";
import { brl, dataBR, hojeISO, mesCurto, rotulo, somar } from "@/lib/formato";

export default async function PortalPendencias({ searchParams }: { searchParams: Promise<{ proprietario?: string }> }) {
  const { proprietario } = await searchParams;
  const { dono, opcoes, somenteVer, supabase } = await donoDoPortal(proprietario);
  if (!dono) return <Aviso tipo="warn">Nenhum proprietário para exibir.</Aviso>;
  const hoje = hojeISO();
  const pend = (await cobrancasDoDono(supabase, dono.id)).filter((c) => c.situacao !== "quitada").sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const vencidas = pend.filter((c) => c.situacao === "aberta" && !emRevisao(c) && c.vencimento < hoje);
  const dias = (v: string) => Math.max(0, Math.round((Date.parse(hoje) - Date.parse(v)) / 86400000));
  return (
    <div>
      {somenteVer ? <SeletorProprietario opcoes={opcoes} atualId={dono.id} caminho="/portal/pendencias" /> : null}
      <Cabecalho titulo="Pendências" subtitulo="Cobranças ainda não quitadas. Não há multa nem juros." />
      <div className="grid">
        <Kpi rotulo="Total pendente" valor={brl(somar(pend.map((c) => c.valor)))} detalhe={`${pend.length} cobrança(s)`} />
        <Kpi rotulo="Vencido" valor={brl(somar(vencidas.map((c) => c.valor)))} cor={vencidas.length ? "bad" : undefined} />
      </div>
      <div className="gap" />
      <Tabela
        colunas={[{ titulo: "Mês" }, { titulo: "Terreno" }, { titulo: "Item" }, { titulo: "Vence" }, { titulo: "Dias de atraso", direita: true, ocultarNoCelular: true }, { titulo: "Valor", direita: true }, { titulo: "Situação" }]}
        linhas={pend.map((c) => [mesCurto(c.competencias?.ref), c.codigo_terreno, rotulo(c.tipo), dataBR(c.vencimento),
          c.situacao === "aberta" && !emRevisao(c) && c.vencimento < hoje ? dias(c.vencimento) : "—", brl(c.valor),
          <SituacaoCobranca key="s" situacao={c.situacao} vencimento={c.vencimento} revisao={emRevisao(c)} />])}
        vazio="Nenhuma pendência. Tudo em dia!"
      />
    </div>
  );
}
