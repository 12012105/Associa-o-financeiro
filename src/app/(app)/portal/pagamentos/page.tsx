import { Aviso, Cabecalho, Pill, Tabela } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { donoDoPortal } from "@/lib/portal";
import { brl, dataHoraBR, mesCurto, rotulo } from "@/lib/formato";

type Inf = { id: string; status: string; informado_em: string; motivo_rejeicao: string | null; motivo_desfazer: string | null;
  cobrancas: { codigo_terreno: string; tipo: string; valor: string; competencias: { ref: string } | null } | null };

export default async function PortalPagamentos({ searchParams }: { searchParams: Promise<{ proprietario?: string }> }) {
  const { proprietario } = await searchParams;
  const { dono, opcoes, somenteVer, supabase } = await donoDoPortal(proprietario);
  if (!dono) return <Aviso tipo="warn">Nenhum proprietário para exibir.</Aviso>;
  const { data } = await supabase
    .from("pagamentos_informados")
    .select("id, status, informado_em, motivo_rejeicao, motivo_desfazer, cobrancas(codigo_terreno, tipo, valor, competencias(ref))")
    .eq("owner_id", dono.id).order("informado_em", { ascending: false }).limit(200);
  const lista = (data ?? []) as unknown as Inf[];
  return (
    <div>
      {somenteVer ? <SeletorProprietario opcoes={opcoes} atualId={dono.id} caminho="/portal/pagamentos" /> : null}
      <Cabecalho titulo="Pagamentos informados" subtitulo="Acompanhe a conferência feita pelo tesoureiro." />
      <Tabela
        colunas={[{ titulo: "Cobrança" }, { titulo: "Valor", direita: true }, { titulo: "Informado em", ocultarNoCelular: true }, { titulo: "Situação" }]}
        linhas={lista.map((i) => [
          `${rotulo(i.cobrancas?.tipo ?? "")} ${mesCurto(i.cobrancas?.competencias?.ref)} · ${i.cobrancas?.codigo_terreno ?? ""}`,
          brl(i.cobrancas?.valor), dataHoraBR(i.informado_em),
          <span key="s"><Pill situacao={i.status} />{i.status === "rejeitado" ? <><br /><span className="mute">Motivo: {i.motivo_rejeicao}</span></> : null}</span>,
        ])}
        vazio="Você ainda não informou nenhum pagamento."
      />
    </div>
  );
}
