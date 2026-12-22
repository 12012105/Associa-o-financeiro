import { Aviso, Cabecalho, Form, Pill, Retorno, SituacaoCobranca, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancasDoDono, donoDoPortal } from "@/lib/portal";
import { brl, dataBR, mesCurto, numero, rotulo } from "@/lib/formato";
import { informarPagamento } from "../actions";

export default async function PortalCobrancas({ searchParams }: { searchParams: Promise<{ proprietario?: string; ok?: string; erro?: string }> }) {
  const { proprietario, ok, erro } = await searchParams;
  const { dono, opcoes, somenteVer, supabase } = await donoDoPortal(proprietario);
  if (!dono) return <Aviso tipo="warn">Nenhum proprietário para exibir.</Aviso>;
  const lista = await cobrancasDoDono(supabase, dono.id);
  return (
    <div>
      {somenteVer ? <SeletorProprietario opcoes={opcoes} atualId={dono.id} caminho="/portal/cobrancas" /> : null}
      <Cabecalho titulo="Minhas cobranças" subtitulo="Cada cobrança é paga por inteiro. Depois de pagar, clique em “Informei o pagamento”." />
      <Retorno ok={ok} erro={erro} />
      <Tabela
        colunas={[{ titulo: "Mês" }, { titulo: "Terreno" }, { titulo: "Item" }, { titulo: "Vence", ocultarNoCelular: true }, { titulo: "Valor", direita: true }, { titulo: "Situação" }, { titulo: "" }]}
        linhas={lista.map((c) => {
          const ultimo = c.pagamentos_informados.find((p) => p.status === "rejeitado");
          return [
            mesCurto(c.competencias?.ref), c.codigo_terreno,
            <span key="i">{rotulo(c.tipo)}{c.consumo !== null ? <span className="mute"> · {numero(c.consumo)} {c.tipo === "agua" ? "L" : "kWh"}</span> : null}</span>,
            dataBR(c.vencimento), brl(c.valor),
            <span key="s"><SituacaoCobranca situacao={c.situacao} vencimento={c.vencimento} />{c.situacao === "aberta" && ultimo ? <><br /><span className="mute">Informe rejeitado: {ultimo.motivo_rejeicao}</span></> : null}</span>,
            c.situacao === "aberta" && !somenteVer ? (
              <Form key="a" action={informarPagamento} voltar="/portal/cobrancas" rotulo="Informei o pagamento" pequeno>
                <input type="hidden" name="cobranca" value={c.id} />
              </Form>
            ) : c.situacao === "aguardando" ? <Pill key="a" situacao="aguardando" /> : "",
          ];
        })}
        vazio="Nenhuma cobrança."
      />
    </div>
  );
}
