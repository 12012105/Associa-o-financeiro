import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho, Pill, Tabela } from "@/components/ui";
import { cobrancas, nomeProprietario, proprietarios, somar, terrenos, totaisPorMes } from "@/lib/demo/dados";
import { brl } from "@/lib/demo/formato";

export default async function Relatorios() {
  await exigirPapel(PAPEIS_EQUIPE);

  const vencidoPorDono = new Map<number, number>();
  for (const c of cobrancas.filter((x) => x.situacao === "vencida")) {
    vencidoPorDono.set(c.proprietarioId, (vencidoPorDono.get(c.proprietarioId) ?? 0) + c.valor);
  }
  const inadimplencia = Array.from(vencidoPorDono.entries()).sort((a, b) => b[1] - a[1]);
  const situacoes = ["liberado", "pendente", "bloqueado"] as const;

  return (
    <div>
      <Cabecalho titulo="Relatórios" subtitulo="Prévia dos relatórios. A exportação em PDF e Excel entra na próxima etapa." />
      <AvisoPrevia />
      <div className="grid2">
        <div className="card">
          <h2>Inadimplência por proprietário</h2>
          <Tabela
            colunas={[{ titulo: "Proprietário" }, { titulo: "Vencido", direita: true }]}
            linhas={inadimplencia.map(([id, v]) => [nomeProprietario(id), brl(v)])}
            vazio="Sem inadimplência."
          />
          <p className="mute">Total vencido: {brl(somar(inadimplencia.map(([, v]) => v)))}</p>
        </div>
        <div className="card">
          <h2>Arrecadação por mês</h2>
          <Tabela
            colunas={[{ titulo: "Mês" }, { titulo: "Pago", direita: true }, { titulo: "Em aberto", direita: true }]}
            linhas={totaisPorMes().map((m) => [m.nome, brl(m.pago), brl(m.aberto)])}
          />
        </div>
        <div className="card">
          <h2>Proprietários por situação do portal</h2>
          <Tabela
            colunas={[{ titulo: "Situação" }, { titulo: "Proprietários", direita: true }]}
            linhas={situacoes.map((s) => [<Pill key={s} situacao={s} />, proprietarios.filter((p) => p.situacao === s).length])}
          />
        </div>
        <div className="card">
          <h2>Terrenos sem proprietário identificado</h2>
          <Tabela
            colunas={[{ titulo: "Terreno" }]}
            linhas={terrenos.filter((t) => t.proprietarioId === null).map((t) => [t.codigo])}
            vazio="Todos os terrenos têm proprietário."
          />
        </div>
      </div>
    </div>
  );
}
