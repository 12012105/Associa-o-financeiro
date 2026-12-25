import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Kpi, Tabela } from "@/components/ui";
import { brl, mesAno, somar } from "@/lib/formato";

type Cob = { valor: string; tipo: string; situacao: string; competencias: { ref: string } | null };
type Desp = { valor: string; data: string };

export default async function Financeiro() {
  await exigirPapel(PAPEIS_EQUIPE);
  const supabase = await createClient();
  const [c, d] = await Promise.all([
    supabase.from("cobrancas").select("valor, tipo, situacao, competencias(ref)").is("cancelada_em", null).limit(5000),
    supabase.from("despesas").select("valor, data").eq("status", "aprovada").limit(5000),
  ]);
  const cobrancas = (c.data ?? []) as unknown as Cob[];
  const despesas = (d.data ?? []) as unknown as Desp[];
  const quitadas = cobrancas.filter((x) => x.situacao === "quitada");
  const receita = somar(quitadas.map((x) => x.valor));
  const gasto = somar(despesas.map((x) => x.valor));
  const meses = [...new Set([...cobrancas.map((x) => x.competencias?.ref ?? ""), ...despesas.map((x) => x.data.slice(0, 7) + "-01")])].filter(Boolean).sort().reverse();

  return (
    <div>
      <Cabecalho titulo="Visão financeira" subtitulo="Receitas confirmadas (cobranças quitadas) e despesas aprovadas." />
      {c.error || d.error ? <Aviso tipo="bad">Não foi possível carregar os dados.</Aviso> : null}
      <div className="grid">
        <Kpi rotulo="Receitas confirmadas" valor={brl(receita)} cor="ok" />
        <Kpi rotulo="Despesas aprovadas" valor={brl(gasto)} />
        <Kpi rotulo="Saldo" valor={brl(receita - gasto)} cor={receita - gasto < 0 ? "bad" : "ok"} />
        <Kpi rotulo="A receber" valor={brl(somar(cobrancas.filter((x) => x.situacao !== "quitada").map((x) => x.valor)))} />
      </div>
      <div className="gap" />
      <div className="card">
        <h2>Por mês</h2>
        <Tabela
          colunas={[{ titulo: "Mês" }, { titulo: "Cobrado", direita: true, ocultarNoCelular: true }, { titulo: "Receita", direita: true }, { titulo: "Despesa", direita: true }, { titulo: "Saldo", direita: true }]}
          linhas={meses.map((m) => {
            const cm = cobrancas.filter((x) => x.competencias?.ref === m);
            const rec = somar(cm.filter((x) => x.situacao === "quitada").map((x) => x.valor));
            const dep = somar(despesas.filter((x) => x.data.slice(0, 7) + "-01" === m).map((x) => x.valor));
            return [mesAno(m), brl(somar(cm.map((x) => x.valor))), brl(rec), brl(dep), brl(rec - dep)];
          })}
          vazio="Sem movimento."
        />
        <p className="mute" style={{ marginTop: 6 }}>A receita entra no mês da competência da cobrança; a despesa, no mês da data lançada.</p>
      </div>
      <div className="gap" />
      <div className="card">
        <h2>Receita por tipo</h2>
        <Tabela
          colunas={[{ titulo: "Tipo" }, { titulo: "Cobrado", direita: true }, { titulo: "Quitado", direita: true }]}
          linhas={(["mensalidade", "agua", "energia"] as const).map((t) => [
            t === "mensalidade" ? "Mensalidade" : t === "agua" ? "Água" : "Energia",
            brl(somar(cobrancas.filter((x) => x.tipo === t).map((x) => x.valor))),
            brl(somar(quitadas.filter((x) => x.tipo === t).map((x) => x.valor))),
          ])}
        />
      </div>
    </div>
  );
}
