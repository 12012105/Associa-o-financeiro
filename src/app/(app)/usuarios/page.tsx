import Link from "next/link";
import { exigirPapel, type Perfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROTULO_PAPEL } from "@/lib/papeis";
import { rotulo } from "@/lib/formato";
import { Aviso, Cabecalho, Pill, Tabela } from "@/components/ui";
import { Form, Retorno } from "@/components/ui";
import { PAPEIS } from "@/lib/papeis";
import { alterarUsuario } from "./actions";
import { LinkSenha, NovoUsuario } from "./Equipe";

type LinhaUsuario = Perfil & { created_at: string };
type Dono = { profile_id: string; full_name: string; portal_status: string; lot_owners: { valid_to: string | null; lots: { code: string } | null }[] };
type Pedido = { id: string; user_id: string; full_name: string; lot_code_informed: string | null; status: string };

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const { perfil } = await exigirPapel(["admin"]);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, active, created_at")
    .order("created_at", { ascending: true });

  const usuarios = (data ?? []) as unknown as LinhaUsuario[];
  const equipe = usuarios.filter((u) => u.role !== "associado").sort((a, b) => Number(b.active) - Number(a.active));
  const outros = usuarios.filter((u) => u.role === "associado");
  // Quem é cada login do portal: pelo cadastro vinculado ou, antes da aprovação, pelo que a pessoa informou no pedido.
  const [d, s, c] = outros.length
    ? await Promise.all([
        supabase.from("owners").select("profile_id, full_name, portal_status, lot_owners(valid_to, lots(code))").not("profile_id", "is", null),
        supabase.from("access_requests").select("id, user_id, full_name, lot_code_informed, status").order("created_at", { ascending: false }).limit(500),
        supabase.rpc("emails_confirmados_solicitacoes"),
      ])
    : [];
  const donos = new Map(((d?.data ?? []) as unknown as Dono[]).map((x) => [x.profile_id, x]));
  const pedidos = (s?.data ?? []) as unknown as Pedido[];
  const confirmados = new Set(((c?.data ?? []) as { solicitacao: string; confirmado: boolean }[]).filter((x) => x.confirmado).map((x) => x.solicitacao));
  const pessoa = (u: LinhaUsuario) => {
    const dono = donos.get(u.id);
    const pedido = pedidos.find((x) => x.user_id === u.id);
    const login = u.email.startsWith("rapido-") ? "entra com lote e PIN" : u.email;
    if (dono) {
      return {
        nome: dono.full_name, login, situacao: `Acesso ao portal: ${rotulo(dono.portal_status).toLowerCase()}`,
        terreno: dono.lot_owners.filter((l) => !l.valid_to).map((l) => l.lots?.code).filter(Boolean).join(", "),
      };
    }
    const situacao = pedido?.status === "pendente"
      ? (c?.error ? "Pedido aguardando aprovação" : confirmados.has(pedido.id) ? "Aguarda a sua aprovação em Solicitações" : "Falta a pessoa confirmar o e-mail")
      : pedido?.status === "rejeitada" ? "Pedido rejeitado" : "Sem ligação com um proprietário";
    return { nome: pedido?.full_name || u.full_name || u.email, login, terreno: pedido?.lot_code_informed ? `${pedido.lot_code_informed} (informado)` : "", situacao };
  };
  const rotuloFuncao = (u: LinhaUsuario) => ((u.role as string) === "view" ? "Consulta (descontinuado)" : (ROTULO_PAPEL[u.role] ?? u.role));
  const funcoes = (atual: string) => (
    <select name="role" defaultValue={atual} aria-label="Função" required>
      {atual ? null : <option value="">Escolha a função…</option>}
      {PAPEIS.filter((p) => p !== "associado").map((p) => <option key={p} value={p}>{ROTULO_PAPEL[p]}</option>)}
    </select>
  );
  const escondidos = (id: string, role: string, ativo: "sim" | "nao") => (
    <>
      <input type="hidden" name="user" value={id} />
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="ativo" value={ativo} />
    </>
  );

  return (
    <div>
      <Cabecalho
        titulo="Usuários e permissões"
        subtitulo="Alterar função ou situação exige justificativa e vai para a auditoria."
      />
      <Retorno ok={ok} erro={erro} />
      {error ? (
        <div className="note bad" role="alert" style={{ marginBottom: 12 }}>
          Não foi possível carregar os usuários.
        </div>
      ) : null}
      {equipe.map((u) => {
        const nome = u.full_name || u.email;
        const eu = u.id === perfil.id;
        return (
          <section key={u.id} className="card" style={{ marginBottom: 12 }} aria-label={nome}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
              <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                <b>{nome}</b>{eu ? " (você)" : ""}
                <br />
                <span className="mute">{u.full_name ? `${u.email} · ` : ""}{rotuloFuncao(u)}</span>
              </div>
              <Pill situacao={u.active ? "ativo" : "inativo"} />
            </div>
            {eu ? <p className="mute" style={{ marginBottom: 0 }}>Ninguém altera a própria função ou situação.</p> : (
              <>
                {u.active ? (
                  <>
                    <details className="det">
                      <summary>Inativar</summary>
                      <p className="mute">A pessoa perde o acesso na hora. O histórico do que ela fez continua guardado, e dá para reativar depois.</p>
                      <Form action={alterarUsuario} voltar="/usuarios" rotulo="Inativar usuário" variante="bad" pequeno>
                        {escondidos(u.id, u.role, "nao")}
                        <input name="justificativa" placeholder="Ex.: troca de tesoureiro" required aria-label="Justificativa para inativar" />
                      </Form>
                    </details>
                    <LinkSenha user={u.id} nome={nome} />
                  </>
                ) : (
                  <details className="det">
                    <summary>Reativar</summary>
                    <Form action={alterarUsuario} voltar="/usuarios" rotulo="Reativar usuário" pequeno>
                      {escondidos(u.id, u.role, "sim")}
                      <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa para reativar" />
                    </Form>
                  </details>
                )}
                <details className="det">
                  <summary>Mudar função</summary>
                  <Form action={alterarUsuario} voltar="/usuarios" rotulo="Salvar função" variante="sec" pequeno>
                    <input type="hidden" name="user" value={u.id} />
                    <input type="hidden" name="ativo" value={u.active ? "sim" : "nao"} />
                    {funcoes(u.role)}
                    <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa para mudar a função" />
                  </Form>
                </details>
              </>
            )}
          </section>
        );
      })}
      {outros.length ? (
        <details className="det">
          <summary>Logins de proprietários ({outros.length})</summary>
          <p className="mute">
            São pessoas do portal, não da equipe. O acesso delas é controlado em{" "}
            <Link href="/solicitacoes" style={{ color: "var(--brand)", fontWeight: 600 }}>Solicitações de acesso</Link> e em{" "}
            <Link href="/proprietarios" style={{ color: "var(--brand)", fontWeight: 600 }}>Proprietários</Link>.
          </p>
          {outros.map((u) => {
            const p = pessoa(u);
            return (
              <section key={u.id} aria-label={p.nome} style={{ borderTop: "1px solid var(--line)", padding: "12px 0" }}>
                <div style={{ overflowWrap: "anywhere" }}>
                  <b>{p.nome}</b>
                  <br />
                  <span className="mute">{p.terreno ? `Terreno ${p.terreno} · ` : ""}{p.login}</span>
                  <br />
                  {p.situacao}
                </div>
                <details className="det">
                  <summary>Dar função na equipe</summary>
                  <p className="mute">Só para quem também vai trabalhar na administração, como tesoureiro ou auditor.</p>
                  <Form action={alterarUsuario} voltar="/usuarios" rotulo="Salvar função" variante="sec" pequeno>
                    <input type="hidden" name="user" value={u.id} />
                    <input type="hidden" name="ativo" value="sim" />
                    {funcoes("")}
                    <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa para dar função" />
                  </Form>
                </details>
              </section>
            );
          })}
        </details>
      ) : null}
      <div className="gap" />
      <div className="card">
        <h2>Novo usuário da equipe</h2>
        <p className="mute">O sistema cria o login e mostra um link para a pessoa escolher a própria senha. Use um e-mail por pessoa. Proprietários não são cadastrados aqui.</p>
        <NovoUsuario />
      </div>
      <div className="gap" />
      <div className="card">
        <h2>O que cada função enxerga</h2>
        <Tabela
          colunas={[
            { titulo: "Função" },
            { titulo: "Cadastros" },
            { titulo: "Contatos" },
            { titulo: "Financeiro" },
            { titulo: "Auditoria" },
          ]}
          linhas={[
            ["Administrador", "Altera", "Sim", "Altera", "Sim"],
            ["Tesoureiro", "Consulta", "Sim", "Altera", "Não"],
            ["Auditor", "Consulta", "Não", "Consulta", "Sim"],
            ["Operador de leituras", "Não", "Não", "Não", "Não"],
          ]}
        />
      </div>
      <div className="gap" />
      <Aviso>Os proprietários entram pelo cadastro público e pelas solicitações de acesso.</Aviso>
    </div>
  );
}
