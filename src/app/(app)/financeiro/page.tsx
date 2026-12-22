import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { AvisoPrevia, Cabecalho, Kpi, Tabela } from "@/components/ui";
import { despesas, somar, totaisPorMes } from "@/lib/demo/dados";
import { brl, dataBR } from "@/lib/demo/formato";

export default async function Financeiro() {
  await exigirPapel(PAPEIS_EQUIPE);
  const meses = totaisPorMes();
  const receitas = meses[2]?.pago ?? 0;
  const gastos = somar(despesas.map((d) => d.valor));
  const saldo = receitas - gastos;

  return (
    <div>
      <Cabecalho titulo="Visão financeira" subtitulo="Dezembro de 2026" />
      <AvisoPrevia>Valores de exemplo. A Etapa 3 liga esta tela aos lançamentos reais.</AvisoPrevia>
      <div className="grid">
        <Kpi rotulo="Receitas" valor={brl(receitas)} cor="ok" />
        <Kpi rotulo="Despesas" valor={brl(gastos)} cor="bad" />
        <Kpi rotulo="Saldo do mês" valor={brl(saldo)} cor={saldo >= 0 ? "ok" : "bad"} />
      </div>
      <div className="gap" />
      <div className="grid2">
        <div className="card">
          <h2>Receitas por mês</h2>
          <Tabela
            colunas={[{ titulo: "Mês" }, { titulo: "Pago", direita: true }, { titulo: "Em aberto", direita: true }]}
            linhas={meses.map((m) => [m.nome, brl(m.pago), brl(m.aberto)])}
          />
        </div>
        <div className="card">
          <h2>Despesas de dezembro</h2>
          <Tabela
            colunas={[{ titulo: "Data" }, { titulo: "Descrição" }, { titulo: "Valor", direita: true }]}
            linhas={despesas.map((d) => [dataBR(d.data), d.descricao, brl(d.valor)])}
          />
        </div>
      </div>
    </div>
  );
}
