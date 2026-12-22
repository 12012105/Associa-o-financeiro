import { Aviso, Cabecalho, Pill, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancasDoDono, donoDoPortal } from "@/lib/portal";
import { brl, dataBR, mesCurto, rotulo } from "@/lib/formato";

type Conf = { cobranca_id: string; conferido_em: string | null; status: string; desfeito_em: string | null };

// Extrato individual: todas as cobranças do proprietário, inclusive as quitadas, com a data da confirmação.
export default async function PortalExtrato({ searchParams }: { searchParams: Promise<{ proprietario?: string }> }) {
  const { proprietario } = await searchParams;
  const { dono, opcoes, somenteVer, supabase } = await donoDoPortal(proprietario);
  if (!dono) return <Aviso tipo="warn">Nenhum proprietário para exibir.</Aviso>;
  const todas = await cobrancasDoDono(supabase, dono.id);
  const { data } = await supabase
    .from("pagamentos_informados")
    .select("cobranca_id, conferido_em, status, desfeito_em")
    .eq("owner_id", dono.id).not("conferido_em", "is", null).is("desfeito_em", null).limit(1000);
  const conf = new Map(((data ?? []) as unknown as Conf[]).filter((c) => c.status === "confirmado").map((c) => [c.cobranca_id, c.conferido_em]));
  return (
    <div>
      {somenteVer ? <SeletorProprietario opcoes={opcoes} atualId={dono.id} caminho="/portal/extrato" /> : null}
      <Cabecalho titulo="Extrato" subtitulo="Histórico das suas cobranças, pagas e em aberto." />
      <Tabela
        colunas={[{ titulo: "Cobrança" }, { titulo: "Vencimento", ocultarNoCelular: true }, { titulo: "Valor", direita: true }, { titulo: "Situação" }]}
        linhas={todas.map((c) => [
          `${rotulo(c.tipo)} ${mesCurto(c.competencias?.ref)} · ${c.codigo_terreno}`,
          dataBR(c.vencimento), brl(c.valor),
          <span key="s"><Pill situacao={c.situacao} />{c.situacao === "quitada" && conf.get(c.id) ? <><br /><span className="mute">Confirmado em {dataBR(conf.get(c.id)!)}</span></> : null}</span>,
        ])}
        vazio="Nenhuma cobrança registrada."
      />
    </div>
  );
}
