import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { Cabecalho, Pill } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancas, proprietarioPorParametro } from "@/lib/demo/dados";
import { brl, dataBR } from "@/lib/demo/formato";

export default async function PortalPendencias({
  searchParams,
}: {
  searchParams: Promise<{ proprietario?: string }>;
}) {
  await exigirPapel(PAPEIS_EQUIPE);
  const { proprietario } = await searchParams;
  const dono = proprietarioPorParametro(proprietario);
  const pendentes = cobrancas.filter((c) => c.proprietarioId === dono.id && c.situacao !== "paga");

  return (
    <div>
      <SeletorProprietario atualId={dono.id} caminho="/portal/pendencias" />
      <Cabecalho titulo="Pendências" subtitulo="O que precisa da sua atenção" />
      <div className="list">
        {pendentes.map((c) => (
          <div className="item" key={c.id}>
            <span>
              <b>{c.descricao}</b> · {c.referencia} · {c.terreno}
              <br />
              <span className="mute">vencimento {dataBR(c.vencimento)}</span>
            </span>
            <span>
              {brl(c.valor)} <Pill situacao={c.situacao} />
            </span>
          </div>
        ))}
        {pendentes.length === 0 ? <div className="note">Você não tem pendências.</div> : null}
      </div>
      <p className="mute">Sem multa, juros ou correção: o valor é sempre o original.</p>
    </div>
  );
}
