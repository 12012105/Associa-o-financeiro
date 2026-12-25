import { ambienteDeTestes } from "@/lib/ambiente";
import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Cabecalho, SituacaoCobranca, Tabela } from "@/components/ui";
import { Imprimir } from "@/components/Imprimir";
import { brl, dataBR, hojeISO, mesAno, mesCurto, rotulo, somar } from "@/lib/formato";

type Cob = {
  codigo_terreno: string; tipo: string; valor: string; vencimento: string; situacao: string;
  competencias: { ref: string } | null; cobranca_responsaveis: { owner_id: string; owners: { full_name: string } | null }[];
};
type Desp = { data: string; descricao: string; valor: string; despesa_categorias: { nome: string } | null };

const TIPOS = [
  ["mensal", "Mensal"], ["anual", "Anual"], ["inadimplencia", "Inadimplência"],
  ["proprietario", "Extrato por proprietário"], ["terreno", "Extrato por terreno"], ["prestacao", "Prestação de contas"],
] as const;

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ r?: string; mes?: string; ano?: string; dono?: string; terreno?: string }> }) {
  await exigirPapel(PAPEIS_EQUIPE);
  const sp = await searchParams;
  const r = TIPOS.some((t) => t[0] === sp.r) ? sp.r! : "mensal";
  const supabase = await createClient();
  const [c, d, o] = await Promise.all([
    supabase.from("cobrancas").select("codigo_terreno, tipo, valor, vencimento, situacao, competencias(ref), cobranca_responsaveis(owner_id, owners(full_name))").is("cancelada_em", null).order("vencimento").limit(5000),
    supabase.from("despesas").select("data, descricao, valor, despesa_categorias(nome)").eq("status", "aprovada").order("data").limit(5000),
    supabase.from("owners").select("id, full_name").order("full_name"),
  ]);
  const cob = (c.data ?? []) as unknown as Cob[];
  const desp = (d.data ?? []) as unknown as Desp[];
  const donos = (o.data ?? []) as unknown as { id: string; full_name: string }[];
  const refs = [...new Set(cob.map((x) => x.competencias?.ref ?? ""))].filter(Boolean).sort().reverse();
  const anos = [...new Set(refs.map((x) => x.slice(0, 4)))];
  const mes = sp.mes && refs.includes(sp.mes) ? sp.mes : refs[0];
  const ano = sp.ano ?? anos[0] ?? String(new Date().getFullYear());
  const hoje = hojeISO();
  const nomes = (x: Cob) => x.cobranca_responsaveis.map((y) => y.owners?.full_name).filter(Boolean).join(", ") || "—";
  const linhaCob = (x: Cob) => [mesCurto(x.competencias?.ref), x.codigo_terreno, rotulo(x.tipo), nomes(x), dataBR(x.vencimento), brl(x.valor), <SituacaoCobranca key="s" situacao={x.situacao} vencimento={x.vencimento} />];
  const colCob = [{ titulo: "Mês" }, { titulo: "Terreno" }, { titulo: "Item" }, { titulo: "Proprietário(s)", ocultarNoCelular: true }, { titulo: "Vence", ocultarNoCelular: true }, { titulo: "Valor", direita: true }, { titulo: "Situação" }];

  let titulo = "";
  let corpo: React.ReactNode = null;
  if (r === "mensal" && mes) {
    const l = cob.filter((x) => x.competencias?.ref === mes);
    const dm = desp.filter((x) => x.data.slice(0, 7) === mes.slice(0, 7));
    titulo = `Relatório mensal · ${mesAno(mes)}`;
    corpo = (
      <>
        <p className="total">Cobrado {brl(somar(l.map((x) => x.valor)))} · Quitado {brl(somar(l.filter((x) => x.situacao === "quitada").map((x) => x.valor)))} · Em aberto {brl(somar(l.filter((x) => x.situacao !== "quitada").map((x) => x.valor)))} · Despesas aprovadas {brl(somar(dm.map((x) => x.valor)))}</p>
        <Tabela colunas={colCob} linhas={l.map(linhaCob)} vazio="Sem cobranças neste mês." />
      </>
    );
  } else if (r === "anual") {
    titulo = `Relatório anual · ${ano}`;
    const ms = refs.filter((x) => x.startsWith(ano)).sort();
    corpo = (
      <Tabela
        colunas={[{ titulo: "Mês" }, { titulo: "Cobrado", direita: true }, { titulo: "Quitado", direita: true }, { titulo: "Em aberto", direita: true }, { titulo: "Despesas", direita: true }, { titulo: "Saldo", direita: true }]}
        linhas={[...ms.map((m) => {
          const l = cob.filter((x) => x.competencias?.ref === m);
          const q = somar(l.filter((x) => x.situacao === "quitada").map((x) => x.valor));
          const g = somar(desp.filter((x) => x.data.slice(0, 7) === m.slice(0, 7)).map((x) => x.valor));
          return [mesAno(m), brl(somar(l.map((x) => x.valor))), brl(q), brl(somar(l.filter((x) => x.situacao !== "quitada").map((x) => x.valor))), brl(g), brl(q - g)];
        })]}
        vazio="Sem dados neste ano."
      />
    );
  } else if (r === "inadimplencia") {
    titulo = `Inadimplência · posição em ${dataBR(hoje)}`;
    const l = cob.filter((x) => x.situacao === "aberta" && x.vencimento < hoje);
    corpo = (
      <>
        <p className="total">{l.length} cobrança(s) vencida(s) · {brl(somar(l.map((x) => x.valor)))}</p>
        <Tabela colunas={colCob} linhas={l.map(linhaCob)} vazio="Nenhuma cobrança vencida." />
      </>
    );
  } else if (r === "proprietario") {
    const dono = donos.find((x) => x.id === sp.dono) ?? donos[0];
    titulo = `Extrato por proprietário · ${dono?.full_name ?? "—"}`;
    const l = cob.filter((x) => x.cobranca_responsaveis.some((y) => y.owner_id === dono?.id));
    corpo = (
      <>
        <p className="total">Cobrado {brl(somar(l.map((x) => x.valor)))} · Quitado {brl(somar(l.filter((x) => x.situacao === "quitada").map((x) => x.valor)))} · Pendente {brl(somar(l.filter((x) => x.situacao !== "quitada").map((x) => x.valor)))}</p>
        <Tabela colunas={colCob} linhas={l.map(linhaCob)} vazio="Sem cobranças para este proprietário." />
      </>
    );
  } else if (r === "terreno") {
    const codigos = [...new Set(cob.map((x) => x.codigo_terreno))].sort();
    const cod = sp.terreno && codigos.includes(sp.terreno) ? sp.terreno : codigos[0];
    titulo = `Extrato por terreno · ${cod ?? "—"}`;
    const l = cob.filter((x) => x.codigo_terreno === cod);
    corpo = (
      <>
        <p className="total">Cobrado {brl(somar(l.map((x) => x.valor)))} · Quitado {brl(somar(l.filter((x) => x.situacao === "quitada").map((x) => x.valor)))} · Pendente {brl(somar(l.filter((x) => x.situacao !== "quitada").map((x) => x.valor)))}</p>
        <Tabela colunas={colCob} linhas={l.map(linhaCob)} vazio="Sem cobranças para este terreno." />
      </>
    );
  } else {
    titulo = `Prestação de contas · ${ano}`;
    const rec = cob.filter((x) => x.situacao === "quitada" && x.competencias?.ref.startsWith(ano));
    const dp = desp.filter((x) => x.data.startsWith(ano));
    const porCat = new Map<string, number>();
    dp.forEach((x) => porCat.set(x.despesa_categorias?.nome ?? "Sem categoria", (porCat.get(x.despesa_categorias?.nome ?? "Sem categoria") ?? 0) + Number(x.valor)));
    corpo = (
      <>
        <p className="total">Receitas {brl(somar(rec.map((x) => x.valor)))} · Despesas {brl(somar(dp.map((x) => x.valor)))} · Saldo {brl(somar(rec.map((x) => x.valor)) - somar(dp.map((x) => x.valor)))}</p>
        <h3>Receitas por tipo</h3>
        <Tabela colunas={[{ titulo: "Tipo" }, { titulo: "Valor", direita: true }]} linhas={(["mensalidade", "agua", "energia"] as const).map((t) => [rotulo(t), brl(somar(rec.filter((x) => x.tipo === t).map((x) => x.valor)))])} />
        <h3>Despesas por categoria</h3>
        <Tabela colunas={[{ titulo: "Categoria" }, { titulo: "Valor", direita: true }]} linhas={[...porCat.entries()].map(([k, v]) => [k, brl(v)])} vazio="Sem despesas aprovadas." />
        <h3>Despesas</h3>
        <Tabela colunas={[{ titulo: "Data" }, { titulo: "Descrição" }, { titulo: "Categoria", ocultarNoCelular: true }, { titulo: "Valor", direita: true }]} linhas={dp.map((x) => [dataBR(x.data), x.descricao, x.despesa_categorias?.nome ?? "—", brl(x.valor)])} />
      </>
    );
  }

  return (
    <div>
      <div className="noprint">
        <Cabecalho titulo="Relatórios" subtitulo="Somente despesas aprovadas e pagamentos confirmados entram nos totais. Cobranças canceladas ficam de fora." acao={<Imprimir />} />
        <form method="get" className="tools">
          <select name="r" defaultValue={r} aria-label="Relatório">{TIPOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          {r === "mensal" ? <select name="mes" defaultValue={mes} aria-label="Mês">{refs.map((x) => <option key={x} value={x}>{mesAno(x)}</option>)}</select> : null}
          {r === "anual" || r === "prestacao" ? <select name="ano" defaultValue={ano} aria-label="Ano">{(anos.length ? anos : [ano]).map((x) => <option key={x} value={x}>{x}</option>)}</select> : null}
          {r === "proprietario" ? <select name="dono" defaultValue={sp.dono} aria-label="Proprietário">{donos.map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</select> : null}
          {r === "terreno" ? <select name="terreno" defaultValue={sp.terreno} aria-label="Terreno">{[...new Set(cob.map((x) => x.codigo_terreno))].sort().map((x) => <option key={x} value={x}>{x}</option>)}</select> : null}
          <button type="submit" className="btn sm">Gerar</button>
        </form>
      </div>
      <div className="imprimir-cab"><b>Associação Estância da Lagoa</b> · [CNPJ e endereço a informar] · emitido em {dataBR(hoje)}</div>
      <h2>{titulo}</h2>
      {corpo}
      <p className="mute">Sem multa ou juros.{ambienteDeTestes() ? " Dados de teste (fictícios)." : ""}</p>
    </div>
  );
}
