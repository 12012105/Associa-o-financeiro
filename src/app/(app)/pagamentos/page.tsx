import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { brl, dataBR, dataHoraBR, mesCurto, rotulo } from "@/lib/formato";
import { conferir, desfazer } from "./actions";

type Informe = {
  id: string; status: string; informado_em: string; conferido_em: string | null;
  motivo_rejeicao: string | null; motivo_desfazer: string | null;
  owners: { full_name: string } | null;
  cobrancas: { codigo_terreno: string; tipo: string; valor: string; vencimento: string; competencias: { ref: string } | null } | null;
};

export default async function Pagamentos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pagamentos_informados")
    .select("id, status, informado_em, conferido_em, motivo_rejeicao, motivo_desfazer, owners(full_name), cobrancas(codigo_terreno, tipo, valor, vencimento, competencias(ref))")
    .order("informado_em", { ascending: false })
    .limit(300);
  const todos = (data ?? []) as unknown as Informe[];
  const fila = todos.filter((i) => i.status === "aguardando");
  const podeConferir = perfil.role === "admin" || perfil.role === "treasurer";
  const admin = perfil.role === "admin";
  const descricao = (i: Informe) =>
    i.cobrancas ? `${rotulo(i.cobrancas.tipo)} ${mesCurto(i.cobrancas.competencias?.ref)} · ${i.cobrancas.codigo_terreno}` : "—";

  return (
    <div>
      <Cabecalho titulo="Pagamentos" subtitulo="O proprietário informa que pagou. O tesoureiro confere e confirma ou rejeita." />
      <Retorno ok={ok} erro={erro} />
      {error ? <Aviso tipo="bad">Não foi possível carregar os pagamentos.</Aviso> : null}

      <div className="card">
        <h2>Aguardando conferência ({fila.length})</h2>
        <Tabela
          colunas={[
            { titulo: "Cobrança" },
            { titulo: "Proprietário", ocultarNoCelular: true },
            { titulo: "Valor", direita: true },
            { titulo: "Informado em", ocultarNoCelular: true },
            { titulo: "" },
          ]}
          linhas={fila.map((i) => [
            descricao(i),
            i.owners?.full_name ?? "—",
            brl(i.cobrancas?.valor),
            dataHoraBR(i.informado_em),
            podeConferir ? (
              <div key="a">
                <Form action={conferir} voltar="/pagamentos" rotulo="Confirmar" pequeno>
                  <input type="hidden" name="informe" value={i.id} />
                  <input type="hidden" name="decisao" value="confirmar" />
                </Form>
                <Form action={conferir} voltar="/pagamentos" rotulo="Rejeitar" variante="bad" pequeno>
                  <input type="hidden" name="informe" value={i.id} />
                  <input type="hidden" name="decisao" value="rejeitar" />
                  <input name="motivo" placeholder="Motivo (obrigatório)" required aria-label="Motivo da rejeição" />
                </Form>
              </div>
            ) : (
              <span key="a" className="mute">somente leitura</span>
            ),
          ])}
          vazio="Nenhum pagamento aguardando conferência."
        />
        <p className="mute" style={{ marginTop: 6 }}>
          Confirmar quita a cobrança por inteiro. Rejeitar exige motivo e a cobrança continua em aberto. O valor não é alterado.
        </p>
      </div>

      <div className="gap" />
      <div className="card">
        <h2>Histórico</h2>
        <Tabela
          colunas={[
            { titulo: "Cobrança" },
            { titulo: "Proprietário", ocultarNoCelular: true },
            { titulo: "Valor", direita: true },
            { titulo: "Situação" },
            { titulo: "Detalhe", ocultarNoCelular: true },
            { titulo: "" },
          ]}
          linhas={todos.filter((i) => i.status !== "aguardando").map((i) => [
            descricao(i),
            i.owners?.full_name ?? "—",
            brl(i.cobrancas?.valor),
            <Pill key="s" situacao={i.status} />,
            <span key="d" className="mute">
              {i.status === "rejeitado" ? `Motivo: ${i.motivo_rejeicao}` : i.status === "desfeito" ? `Desfeito: ${i.motivo_desfazer}` : i.conferido_em ? `Conferido em ${dataBR(i.conferido_em)}` : ""}
            </span>,
            admin && i.status === "confirmado" ? (
              <Form key="u" action={desfazer} voltar="/pagamentos" rotulo="Desfazer" variante="bad" pequeno>
                <input type="hidden" name="informe" value={i.id} />
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>
            ) : (
              ""
            ),
          ])}
          vazio="Nenhum informe conferido ainda."
        />
      </div>
    </div>
  );
}
