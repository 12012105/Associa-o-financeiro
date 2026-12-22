import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { Cabecalho, Kpi, Pill } from "@/components/ui";
import { SeletorProprietario } from "@/components/SeletorProprietario";
import { cobrancas, proprietarioPorParametro, somar, terrenosDoProprietario } from "@/lib/demo/dados";
import { brl, dataBR } from "@/lib/demo/formato";

export default async function PortalPainel({
  searchParams,
}: {
  searchParams: Promise<{ proprietario?: string }>;
}) {
  await exigirPapel(PAPEIS_EQUIPE);
  const { proprietario } = await searchParams;
  const dono = proprietarioPorParametro(proprietario);
  const minhas = cobrancas.filter((c) => c.proprietarioId === dono.id);
  const abertas = minhas.filter((c) => c.situacao !== "paga");
  const vencidas = minhas.filter((c) => c.situacao === "vencida");

  return (
    <div>
      <SeletorProprietario atualId={dono.id} caminho="/portal" />
      <Cabecalho
        titulo={`Olá, ${dono.nome.split(" ")[0]}`}
        subtitulo={`Terrenos: ${terrenosDoProprietario(dono.id).join(", ")}`}
      />
      <div className="grid">
        <Kpi
          rotulo="Situação"
          valor={<span style={{ fontSize: 22 }}>{vencidas.length ? "Com pendências" : "Em dia"}</span>}
          cor={vencidas.length ? "bad" : "ok"}
        />
        <Kpi rotulo="Em aberto" valor={brl(somar(abertas.map((c) => c.valor)))} detalhe={`${abertas.length} cobranças`} />
        <Kpi rotulo="Vencido" valor={brl(somar(vencidas.map((c) => c.valor)))} cor={vencidas.length ? "bad" : undefined} />
      </div>
      <div className="gap" />
      <div className="card">
        <h2>Próximas cobranças</h2>
        <div className="list">
          {abertas.slice(0, 4).map((c) => (
            <div className="item" key={c.id}>
              <span>
                <b>{c.referencia}</b> · {c.terreno}
                <br />
                <span className="mute">vence em {dataBR(c.vencimento)}</span>
              </span>
              <span>
                {brl(c.valor)} <Pill situacao={c.situacao} />
              </span>
            </div>
          ))}
          {abertas.length === 0 ? <p className="mute">Nenhuma cobrança em aberto. Obrigado!</p> : null}
        </div>
      </div>
    </div>
  );
}
