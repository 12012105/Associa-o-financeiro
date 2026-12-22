import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { brl, dataBR, hojeISO, somar } from "@/lib/formato";
import { decidir, estornar, lancar, reenviar, salvarCategoria } from "./actions";

type Despesa = {
  id: string; data: string; descricao: string; valor: string; status: string; motivo: string | null;
  motivo_estorno: string | null; lancada_por: string; categoria_id: string; despesa_categorias: { nome: string } | null;
};
type Categoria = { id: string; nome: string; ativa: boolean };

export default async function Despesas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const [d, c] = await Promise.all([
    supabase.from("despesas").select("id, data, descricao, valor, status, motivo, motivo_estorno, lancada_por, categoria_id, despesa_categorias(nome)").order("data", { ascending: false }).limit(400),
    supabase.from("despesa_categorias").select("id, nome, ativa").order("nome"),
  ]);
  const despesas = (d.data ?? []) as unknown as Despesa[];
  const categorias = (c.data ?? []) as unknown as Categoria[];
  const ativas = categorias.filter((x) => x.ativa);
  const admin = perfil.role === "admin";
  const podeLancar = admin || perfil.role === "treasurer";
  const aguardando = despesas.filter((x) => x.status === "aguardando");
  const rejeitadas = despesas.filter((x) => x.status === "rejeitada" && x.lancada_por === perfil.id);
  const aprovadas = despesas.filter((x) => x.status === "aprovada");

  return (
    <div>
      <Cabecalho titulo="Despesas" subtitulo="O tesoureiro lança, o administrador aprova. Só despesa aprovada entra nos relatórios." />
      <Retorno ok={ok} erro={erro} />
      {d.error ? <Aviso tipo="bad">Não foi possível carregar as despesas.</Aviso> : null}

      {podeLancar ? (
        <div className="card">
          <h2>Lançar despesa</h2>
          <Form action={lancar} voltar="/despesas" rotulo="Lançar">
            <input type="date" name="data" defaultValue={hojeISO()} required aria-label="Data" />
            <input name="descricao" placeholder="Descrição" required aria-label="Descrição" />
            <select name="categoria" required aria-label="Categoria">
              <option value="">Categoria…</option>
              {ativas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
            <input name="valor" placeholder="Valor (R$)" inputMode="decimal" required aria-label="Valor" />
          </Form>
        </div>
      ) : null}

      {rejeitadas.length ? (
        <>
          <div className="gap" />
          <div className="card">
            <h2>Rejeitadas: corrija e reenvie</h2>
            {rejeitadas.map((x) => (
              <div key={x.id} className="item" style={{ display: "block" }}>
                <p style={{ margin: "0 0 6px" }}><b>{x.descricao}</b> · {brl(x.valor)} · <span style={{ color: "var(--bad)" }}>Motivo: {x.motivo}</span></p>
                <Form action={reenviar} voltar="/despesas" rotulo="Reenviar" pequeno>
                  <input type="hidden" name="id" value={x.id} />
                  <input type="date" name="data" defaultValue={x.data} required aria-label="Data" />
                  <input name="descricao" defaultValue={x.descricao} required aria-label="Descrição" />
                  <select name="categoria" defaultValue={x.categoria_id} aria-label="Categoria">
                    {ativas.map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}
                  </select>
                  <input name="valor" defaultValue={x.valor} required aria-label="Valor" />
                </Form>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <div className="gap" />
      <div className="card">
        <h2>Aguardando aprovação ({aguardando.length})</h2>
        <Tabela
          colunas={[{ titulo: "Data" }, { titulo: "Descrição" }, { titulo: "Categoria", ocultarNoCelular: true }, { titulo: "Valor", direita: true }, { titulo: "" }]}
          linhas={aguardando.map((x) => [
            dataBR(x.data), x.descricao, x.despesa_categorias?.nome ?? "—", brl(x.valor),
            admin ? (
              <div key="a">
                <Form action={decidir} voltar="/despesas" rotulo="Aprovar" pequeno>
                  <input type="hidden" name="id" value={x.id} />
                  <input type="hidden" name="decisao" value="aprovar" />
                </Form>
                <Form action={decidir} voltar="/despesas" rotulo="Rejeitar" variante="bad" pequeno>
                  <input type="hidden" name="id" value={x.id} />
                  <input type="hidden" name="decisao" value="rejeitar" />
                  <input name="motivo" placeholder="Motivo" required aria-label="Motivo" />
                </Form>
              </div>
            ) : (
              ""
            ),
          ])}
          vazio="Nenhuma despesa aguardando aprovação."
        />
      </div>

      <div className="gap" />
      <div className="card">
        <h2>Todas as despesas</h2>
        <Tabela
          colunas={[{ titulo: "Data" }, { titulo: "Descrição" }, { titulo: "Categoria", ocultarNoCelular: true }, { titulo: "Valor", direita: true }, { titulo: "Situação" }, { titulo: "" }]}
          linhas={despesas.map((x) => [
            dataBR(x.data), x.descricao, x.despesa_categorias?.nome ?? "—", brl(x.valor),
            <span key="s"><Pill situacao={x.status} />{x.motivo && x.status === "rejeitada" ? <><br /><span className="mute">{x.motivo}</span></> : null}{x.motivo_estorno ? <><br /><span className="mute">{x.motivo_estorno}</span></> : null}</span>,
            admin && x.status === "aprovada" ? (
              <Form key="e" action={estornar} voltar="/despesas" rotulo="Estornar" variante="bad" pequeno>
                <input type="hidden" name="id" value={x.id} />
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>
            ) : (
              ""
            ),
          ])}
          vazio="Nenhuma despesa lançada."
        />
        <p className="total" style={{ marginTop: 8 }}>Aprovadas: {brl(somar(aprovadas.map((x) => x.valor)))}</p>
      </div>

      {admin ? (
        <>
          <div className="gap" />
          <div className="card">
            <h2>Categorias</h2>
            <div className="list">
              {categorias.map((x) => (
                <div className="item" key={x.id}>
                  <span>{x.nome} {x.ativa ? "" : <span className="mute">(inativa)</span>}</span>
                  <Form action={salvarCategoria} voltar="/despesas" rotulo={x.ativa ? "Inativar" : "Reativar"} variante="sec" pequeno>
                    <input type="hidden" name="id" value={x.id} />
                    <input type="hidden" name="nome" value={x.nome} />
                    <input type="hidden" name="ativa" value={x.ativa ? "nao" : "sim"} />
                  </Form>
                </div>
              ))}
            </div>
            <details className="det">
              <summary>Nova categoria</summary>
              <Form action={salvarCategoria} voltar="/despesas" rotulo="Salvar">
                <input name="nome" placeholder="Nome da categoria" required aria-label="Nome" />
              </Form>
            </details>
          </div>
        </>
      ) : null}
    </div>
  );
}
