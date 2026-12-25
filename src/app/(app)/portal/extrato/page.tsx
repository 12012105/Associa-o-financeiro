import { Aviso, Cabecalho, SituacaoCobranca, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancasDoDono, donoDoPortal, emRevisao } from "@/lib/portal";
import { brl, dataBR, mesCurto, rotulo } from "@/lib/formato";

// Extrato individual: todas as cobranças do proprietário, inclusive as quitadas, com a data da confirmação.
export default async function PortalExtrato({ searchParams }: { searchParams: Promise<{ proprietario?: string }> }) {
  const { proprietario } = await searchParams;
  const { dono, opcoes, somenteVer, supabase } = await donoDoPortal(proprietario);
  if (!dono) return <Aviso tipo="warn">Nenhum proprietário para exibir.</Aviso>;
  const todas = await cobrancasDoDono(supabase, dono.id, true);
  // Vale para o informe do proprietário, de um coproprietário ou para o registro do tesoureiro.
  const conf = new Map(todas.map((c) => [c.id, c.pagamentos_informados.find((p) => p.status === "confirmado")?.conferido_em]));
  return (
    <div>
      {somenteVer ? <SeletorProprietario opcoes={opcoes} atualId={dono.id} caminho="/portal/extrato" /> : null}
      <Cabecalho titulo="Extrato" subtitulo="Histórico das suas cobranças, pagas, em aberto e canceladas. Cancelada não precisa ser paga." />
      <Tabela
        colunas={[{ titulo: "Cobrança" }, { titulo: "Vencimento", ocultarNoCelular: true }, { titulo: "Valor", direita: true }, { titulo: "Situação" }]}
        linhas={todas.map((c) => [
          `${rotulo(c.tipo)} ${mesCurto(c.competencias?.ref)} · ${c.codigo_terreno}`,
          dataBR(c.vencimento), c.motivo_cancelamento ? <s key="v">{brl(c.valor)}</s> : brl(c.valor),
          <span key="s"><SituacaoCobranca situacao={c.situacao} vencimento={c.vencimento} revisao={emRevisao(c)} />{c.situacao === "quitada" && conf.get(c.id) ? <><br /><span className="mute">Confirmado em {dataBR(conf.get(c.id)!)}</span></> : null}{c.motivo_cancelamento ? <><br /><span className="mute">Motivo: {c.motivo_cancelamento}</span></> : null}</span>,
        ])}
        vazio="Nenhuma cobrança registrada."
      />
    </div>
  );
}
