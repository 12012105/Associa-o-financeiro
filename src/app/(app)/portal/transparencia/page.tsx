import { redirect } from "next/navigation";
import { Aviso, Cabecalho, Kpi, Tabela } from "@/components/ui";
import { exigirUsuario } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { brl, dataBR, mesAno } from "@/lib/formato";

type Valor = { valor?: number | string; quantidade?: number; percentual?: number; oculto: boolean };
type Resumo = {
  data_referencia: string;
  arrecadado: Valor; despesas: { valor: number | string }; saldo: Valor;
  em_aberto: Valor; vencido: Valor; inadimplencia: Valor;
  serie_mensal: { ref: string; arrecadado: Valor; em_aberto: Valor }[];
};

const OCULTO = <span className="mute">Oculto (poucos registros)</span>;
const dinheiro = (v: Valor) => (v.oculto ? OCULTO : brl(v.valor));

// Resumo agregado da associação. Nunca mostra terrenos, nomes ou quem deve: a função do banco só devolve totais.
export default async function PortalTransparencia() {
  const { perfil } = await exigirUsuario();
  if (perfil.role === "leitor") redirect("/leituras");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("transparencia_financeira");
  if (error || !data) return <Aviso tipo="warn">Não foi possível carregar o resumo financeiro agora.</Aviso>;
  const r = data as unknown as Resumo;
  return (
    <div>
      <Cabecalho titulo="Resumo financeiro da associação" subtitulo={`Totais gerais até ${dataBR(r.data_referencia)}. Não mostra terrenos nem pessoas.`} />
      <div className="grid">
        <Kpi rotulo="Total arrecadado" valor={dinheiro(r.arrecadado)} cor="ok" />
        <Kpi rotulo="Despesas aprovadas" valor={brl(r.despesas.valor)} />
        <Kpi rotulo="Saldo" valor={dinheiro(r.saldo)} />
        <Kpi rotulo="Em aberto" valor={dinheiro(r.em_aberto)} detalhe={r.em_aberto.oculto ? undefined : `${r.em_aberto.quantidade} cobrança(s)`} />
        <Kpi rotulo="Vencido" valor={dinheiro(r.vencido)} detalhe={r.vencido.oculto ? undefined : `${r.vencido.quantidade} cobrança(s)`} cor={!r.vencido.oculto && Number(r.vencido.valor) > 0 ? "bad" : undefined} />
        <Kpi rotulo="Inadimplência" valor={r.inadimplencia.oculto ? OCULTO : `${String(r.inadimplencia.percentual).replace(".", ",")}%`} detalhe="das cobranças já vencidas" />
      </div>
      <div className="gap" />
      <div className="card">
        <h2>Evolução mensal</h2>
        <Tabela
          colunas={[{ titulo: "Mês" }, { titulo: "Arrecadado", direita: true }, { titulo: "Em aberto", direita: true }]}
          linhas={r.serie_mensal.slice().reverse().map((m) => [mesAno(m.ref), dinheiro(m.arrecadado), dinheiro(m.em_aberto)])}
          vazio="Sem meses fechados."
        />
      </div>
      <div className="gap" />
      <Aviso>Valores com poucos registros ficam ocultos para proteger a privacidade dos proprietários.</Aviso>
    </div>
  );
}
