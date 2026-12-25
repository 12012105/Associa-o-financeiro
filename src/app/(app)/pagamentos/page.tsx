import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { brl, dataBR, dataHoraBR, mesCurto, rotulo } from "@/lib/formato";
import { conferir, desfazer, registrar } from "./actions";

type Informe = {
  id: string; status: string; informado_em: string; conferido_em: string | null;
  motivo_rejeicao: string | null; motivo_desfazer: string | null;
  origem: string; justificativa_registro: string | null;
  owners: { full_name: string } | null;
  cobrancas: { codigo_terreno: string; tipo: string; valor: string; vencimento: string; competencias: { ref: string } | null; cobranca_responsaveis: Responsavel[] } | null;
};
type Responsavel = { owners: { full_name: string } | null };
type Aberta = { id: string; tipo: string; valor: string; vencimento: string; competencias: { ref: string } | null; cobranca_responsaveis: Responsavel[] };

const nomes = (r?: Responsavel[]) => (r ?? []).map((x) => x.owners?.full_name).filter(Boolean).join(", ") || "—";

export default async function Pagamentos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; terreno?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro, terreno = "" } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pagamentos_informados")
    .select("id, status, informado_em, conferido_em, motivo_rejeicao, motivo_desfazer, origem, justificativa_registro, owners(full_name), cobrancas(codigo_terreno, tipo, valor, vencimento, competencias(ref), cobranca_responsaveis(owners(full_name)))")
    .order("informado_em", { ascending: false })
    .limit(300);
  const todos = (data ?? []) as unknown as Informe[];
  const fila = todos.filter((i) => i.status === "aguardando");
  const podeConferir = perfil.role === "admin" || perfil.role === "treasurer";
  const admin = perfil.role === "admin";
  const tesoureiro = perfil.role === "treasurer";

  // Registro pelo tesoureiro: escolhe o terreno e vê só as cobranças em aberto dele.
  let terrenos: { id: string; code: string }[] = [];
  let abertas: Aberta[] = [];
  let erroAbertas = false;
  if (tesoureiro) {
    const { data: ls, error: e1 } = await supabase.from("lots").select("id, code").order("code");
    terrenos = (ls ?? []) as unknown as { id: string; code: string }[];
    erroAbertas = !!e1;
    if (terrenos.some((t) => t.id === terreno)) {
      const { data: ab, error: e2 } = await supabase
        .from("cobrancas")
        .select("id, tipo, valor, vencimento, competencias!inner(ref, status), cobranca_responsaveis(owners(full_name))")
        .eq("lot_id", terreno).eq("situacao", "aberta").eq("competencias.status", "fechada").order("vencimento");
      abertas = (ab ?? []) as unknown as Aberta[];
      erroAbertas = erroAbertas || !!e2;
    }
  }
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

      {tesoureiro ? (
        <>
          <div className="gap" />
          <div className="card">
            <h2>Registrar pagamento sem portal</h2>
            <p className="mute">
              Use quando o proprietário pagou e não informou pelo portal. Confira o recebimento antes: a cobrança é quitada por
              inteiro na hora, e só o administrador pode desfazer. A justificativa fica na auditoria e o proprietário pode vê-la.
            </p>
            <form method="get" className="tools">
              <select name="terreno" defaultValue={terreno} aria-label="Terreno" required>
                <option value="">Escolha o terreno</option>
                {terrenos.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}
              </select>
              <button type="submit" className="btn sm">Ver cobranças em aberto</button>
            </form>
            {erroAbertas ? <Aviso tipo="bad">Não foi possível carregar as cobranças em aberto.</Aviso> : null}
            {terreno && !erroAbertas ? (
              <Tabela
                colunas={[
                  { titulo: "Cobrança" },
                  { titulo: "Responsável", ocultarNoCelular: true },
                  { titulo: "Vence", ocultarNoCelular: true },
                  { titulo: "Valor", direita: true },
                  { titulo: "" },
                ]}
                linhas={abertas.map((c) => [
                  `${rotulo(c.tipo)} ${mesCurto(c.competencias?.ref)}`,
                  nomes(c.cobranca_responsaveis),
                  dataBR(c.vencimento),
                  brl(c.valor),
                  <Form key={c.id} action={registrar} voltar="/pagamentos" rotulo="Registrar pagamento" pequeno>
                    <input type="hidden" name="cobranca" value={c.id} />
                    <input name="justificativa" placeholder="Justificativa (obrigatória)" required aria-label="Justificativa do registro" />
                  </Form>,
                ])}
                vazio="Nenhuma cobrança em aberto neste terreno. Mês reaberto só aparece depois de fechado de novo."
              />
            ) : null}
          </div>
        </>
      ) : null}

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
            i.origem === "tesoureiro" ? nomes(i.cobrancas?.cobranca_responsaveis) : (i.owners?.full_name ?? "—"),
            brl(i.cobrancas?.valor),
            <Pill key="s" situacao={i.status} />,
            <span key="d" className="mute">
              {i.origem === "tesoureiro" ? <>Registrado pelo tesoureiro: {i.justificativa_registro}<br /></> : null}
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
