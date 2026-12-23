import { exigirPapel } from "@/lib/auth";
import { PAPEIS_EQUIPE } from "@/lib/papeis";
import { createClient } from "@/lib/supabase/server";
import { Aviso, Cabecalho, Form, Pill, Retorno, Tabela } from "@/components/ui";
import { dataBR } from "@/lib/formato";
import { aprovar, rejeitar, reabrir } from "./actions";

type Sol = { id: string; full_name: string; email: string; phone: string | null; cpf_last4: string | null; lot_code_informed: string | null; status: string; review_note: string | null; created_at: string };

export default async function Solicitacoes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { perfil } = await exigirPapel(PAPEIS_EQUIPE);
  const { ok, erro } = await searchParams;
  const supabase = await createClient();
  const [s, o] = await Promise.all([
    supabase.from("access_requests").select("id, full_name, email, phone, cpf_last4, lot_code_informed, status, review_note, created_at").order("created_at", { ascending: false }).limit(200),
    supabase.from("owners").select("id, full_name").eq("active", true).is("profile_id", null).order("full_name"),
  ]);
  // Confirmação do e-mail: automática, pelo link. Sem ela, o banco recusa a aprovação.
  const c = perfil.role === "auditor" ? null : await supabase.rpc("emails_confirmados_solicitacoes");
  const confirmados = new Set(((c?.data ?? []) as { solicitacao: string; confirmado: boolean }[]).filter((x) => x.confirmado).map((x) => x.solicitacao));
  const lista = (s.data ?? []) as unknown as Sol[];
  const donos = (o.data ?? []) as unknown as { id: string; full_name: string }[];
  const admin = perfil.role === "admin";

  return (
    <div>
      <Cabecalho titulo="Solicitações de acesso" subtitulo="Cadastros feitos na página pública, aguardando validação do administrador." />
      <Retorno ok={ok} erro={erro} />
      {s.error ? <Aviso tipo="bad">Não foi possível carregar as solicitações.</Aviso> : null}
      <Tabela
        colunas={[{ titulo: "Solicitante" }, { titulo: "Terreno informado", ocultarNoCelular: true }, { titulo: "Data", ocultarNoCelular: true }, { titulo: "Situação" }, { titulo: "" }]}
        linhas={lista.map((x) => [
          <span key="n"><b>{x.full_name}</b><br /><span className="mute">CPF final {x.cpf_last4 ?? "—"}<br />{x.email}{x.phone ? <><br />{x.phone}</> : null}</span></span>,
          x.lot_code_informed ?? "—",
          dataBR(x.created_at),
          <span key="s"><Pill situacao={x.status === "pendente" ? "pendente" : x.status === "aprovada" ? "aprovada" : "rejeitada"} />{x.review_note ? <><br /><span className="mute">{x.review_note}</span></> : null}{x.status === "pendente" && c && !c.error ? <><br /><span className="mute">{confirmados.has(x.id) ? "E-mail confirmado" : "Aguardando a pessoa confirmar o e-mail"}</span></> : null}</span>,
          admin && x.status === "pendente" ? (
            <div key="a">
              {confirmados.has(x.id) ? <Form action={aprovar} voltar="/solicitacoes" rotulo="Aprovar" pequeno>
                <input type="hidden" name="id" value={x.id} />
                <select name="owner" required aria-label="Vincular ao proprietário">
                  <option value="">Vincular a…</option>
                  {donos.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
                </select>
                <label style={{ fontSize: 12 }}><input type="checkbox" name="identidade" /> Identidade conferida</label>
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form> : null}
              <Form action={rejeitar} voltar="/solicitacoes" rotulo="Rejeitar" variante="bad" pequeno>
                <input type="hidden" name="id" value={x.id} />
                <input name="motivo" placeholder="Motivo" required aria-label="Motivo" />
              </Form>
            </div>
          ) : admin && x.status === "rejeitada" ? (
            <Form key="a" action={reabrir} voltar="/solicitacoes" rotulo="Reabrir" variante="sec" pequeno>
              <input type="hidden" name="id" value={x.id} />
              <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
            </Form>
          ) : (
            ""
          ),
        ])}
        vazio="Nenhuma solicitação."
      />
      <div className="gap" />
      <div className="card">
        <h2>Como a administração valida</h2>
        <div className="list">
          <div className="item">1. Confere se a pessoa é a proprietária do terreno informado</div>
          <div className="item">2. Vincula ao cadastro de proprietário correspondente</div>
          <div className="item">3. Aprova ou rejeita, sempre com justificativa</div>
        </div>
      </div>
    </div>
  );
}
