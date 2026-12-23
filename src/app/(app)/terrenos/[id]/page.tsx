import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { dataBR, mesCurto, rotulo } from "@/lib/formato";
import {
  adicionarProprietario,
  cadastrarMedidor,
  encerrarContribuinte,
  inativarMedidor,
  marcarContribuinte,
  removerProprietario,
  trocarProprietario,
} from "../actions";

type Vinculo = { owner_id: string; valid_from: string; valid_to: string | null; owners: { full_name: string } | null };

export default async function DetalheTerreno({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const podeEditar = perfil.role === "admin";

  const { data: lot } = await supabase.from("lots").select("id, code, description, active").eq("id", id).maybeSingle();
  if (!lot) notFound();
  const [vinc, contrib, medidores, donos] = await Promise.all([
    supabase.from("lot_owners").select("owner_id, valid_from, valid_to, owners(full_name)").eq("lot_id", id).order("valid_from", { ascending: false }),
    supabase.from("lot_contribuinte").select("id, comp_inicio, comp_fim, justificativa").eq("lot_id", id).order("comp_inicio", { ascending: false }),
    supabase.from("meters").select("id, tipo, identificacao, active").eq("lot_id", id).order("tipo"),
    podeEditar ? supabase.from("owners").select("id, full_name").eq("active", true).order("full_name") : Promise.resolve({ data: [] }),
  ]);
  const vinculos = (vinc.data ?? []) as unknown as Vinculo[];
  const atuais = vinculos.filter((v) => !v.valid_to);
  const periodos = (contrib.data ?? []) as unknown as { id: string; comp_inicio: string; comp_fim: string | null; justificativa: string }[];
  const medidoresLista = (medidores.data ?? []) as unknown as { id: string; tipo: string; identificacao: string | null; active: boolean }[];
  const proprietarios = (donos.data ?? []) as unknown as { id: string; full_name: string }[];
  const aberto = periodos.find((p) => !p.comp_fim);
  const voltar = `/terrenos/${id}`;
  const l = lot as unknown as { id: string; code: string; description: string | null };

  return (
    <div>
      <Cabecalho titulo={`Terreno ${l.code}`} subtitulo={l.description ?? undefined} acao={<Link href="/terrenos" className="btn sm sec">Voltar</Link>} />
      <Retorno ok={ok} erro={erro} />

      <div className="card">
        <h2>Proprietários e histórico</h2>
        <Tabela
          colunas={[{ titulo: "Proprietário" }, { titulo: "Desde" }, { titulo: "Até" }, { titulo: "" }]}
          linhas={vinculos.map((v) => [
            <b key="n">{v.owners?.full_name ?? "—"}</b>,
            v.valid_from === "2000-01-01" ? <span key="d" className="mute">Não informada</span> : dataBR(v.valid_from),
            v.valid_to ? dataBR(v.valid_to) : <Pill key="a" situacao="ativo" />,
            "",
          ])}
          vazio="Nenhum proprietário vinculado."
        />
        <p className="mute" style={{ marginTop: 8 }}>
          Na transferência não se exige leitura, o consumo não é dividido e a última leitura é mantida. A mensalidade do mês da
          transferência continua com o proprietário anterior.
        </p>
        {podeEditar ? (
          <>
            <details className="det">
              <summary>Trocar proprietário (transferência)</summary>
              <Form action={trocarProprietario} voltar={voltar} rotulo="Trocar">
                <input type="hidden" name="lot" value={l.id} />
                <select name="owner" required aria-label="Novo proprietário">
                  <option value="">Novo proprietário…</option>
                  {proprietarios.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
                </select>
                <input type="date" name="data" required aria-label="Data da transferência" />
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>
            </details>
            <details className="det">
              <summary>Adicionar proprietário (copropriedade)</summary>
              <Form action={adicionarProprietario} voltar={voltar} rotulo="Adicionar">
                <input type="hidden" name="lot" value={l.id} />
                <select name="owner" required aria-label="Proprietário">
                  <option value="">Proprietário…</option>
                  {proprietarios.map((o) => <option key={o.id} value={o.id}>{o.full_name}</option>)}
                </select>
                <input type="date" name="data" required aria-label="Data de início" />
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>
            </details>
            {atuais.length > 1 ? (
              <details className="det">
                <summary>Remover um dos proprietários</summary>
                <Form action={removerProprietario} voltar={voltar} rotulo="Remover" variante="bad">
                  <input type="hidden" name="lot" value={l.id} />
                  <select name="owner" required aria-label="Proprietário a remover">
                    {atuais.map((v) => <option key={v.owner_id} value={v.owner_id}>{v.owners?.full_name}</option>)}
                  </select>
                  <input type="date" name="data" required aria-label="Data" />
                  <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
                </Form>
              </details>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="gap" />
      <div className="card">
        <h2>Contribuinte (mensalidade de R$ 35)</h2>
        <Tabela
          colunas={[{ titulo: "De" }, { titulo: "Até" }, { titulo: "Justificativa", ocultarNoCelular: true }]}
          linhas={periodos.map((p) => [mesCurto(p.comp_inicio), p.comp_fim ? mesCurto(p.comp_fim) : "em vigor", p.justificativa])}
          vazio="Este terreno não é contribuinte."
        />
        {podeEditar ? (
          aberto ? (
            <details className="det">
              <summary>Encerrar período de contribuinte</summary>
              <Form action={encerrarContribuinte} voltar={voltar} rotulo="Encerrar" variante="bad">
                <input type="hidden" name="lot" value={l.id} />
                <input type="month" name="competencia" required aria-label="Última competência" />
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>
            </details>
          ) : (
            <details className="det">
              <summary>Marcar como contribuinte</summary>
              <Form action={marcarContribuinte} voltar={voltar} rotulo="Marcar">
                <input type="hidden" name="lot" value={l.id} />
                <input type="month" name="competencia" required aria-label="Competência inicial" />
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>
            </details>
          )
        ) : null}
      </div>

      <div className="gap" />
      <div className="card">
        <h2>Medidores</h2>
        <Tabela
          colunas={[{ titulo: "Tipo" }, { titulo: "Identificação" }, { titulo: "Situação" }, { titulo: "" }]}
          linhas={medidoresLista.map((m) => [
            rotulo(m.tipo),
            m.identificacao ?? "—",
            <Pill key="s" situacao={m.active ? "ativo" : "inativo"} />,
            podeEditar && m.active ? (
              <Form key="i" action={inativarMedidor} voltar={voltar} rotulo="Inativar" variante="bad" pequeno>
                <input type="hidden" name="meter" value={m.id} />
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>
            ) : (
              ""
            ),
          ])}
          vazio="Sem medidores. Terreno sem medidor não recebe cobrança automática de água ou energia."
        />
        {podeEditar ? (
          <details className="det">
            <summary>Cadastrar medidor</summary>
            <Form action={cadastrarMedidor} voltar={voltar} rotulo="Cadastrar">
              <input type="hidden" name="lot" value={l.id} />
              <select name="tipo" required aria-label="Tipo de medidor">
                <option value="agua">Água (hidrômetro)</option>
                <option value="energia">Energia</option>
              </select>
              <input name="identificacao" placeholder="Identificação (opcional)" aria-label="Identificação" />
            </Form>
          </details>
        ) : null}
      </div>
      {!podeEditar ? <Aviso>Somente o administrador altera cadastros.</Aviso> : null}
    </div>
  );
}
