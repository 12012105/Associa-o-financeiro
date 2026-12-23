import { exigirPapel, type Perfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROTULO_PAPEL } from "@/lib/papeis";
import { Aviso, Cabecalho, Pill, Tabela } from "@/components/ui";
import { Form, Retorno } from "@/components/ui";
import { PAPEIS } from "@/lib/papeis";
import { alterarUsuario } from "./actions";
import { LinkSenha, NovoUsuario } from "./Equipe";

type LinhaUsuario = Perfil & { created_at: string };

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
  const rotuloFuncao = (u: LinhaUsuario) => ((u.role as string) === "view" ? "Consulta (descontinuado)" : (ROTULO_PAPEL[u.role] ?? u.role));
  const funcoes = (atual: string) => (
    <select name="role" defaultValue={atual} aria-label="Função">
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
          <summary>Logins que não são da equipe ({outros.length})</summary>
          <p className="mute">São proprietários do portal ou cadastros sem função. O acesso dos proprietários é controlado em Proprietários e em Solicitações de acesso.</p>
          <Tabela
            colunas={[{ titulo: "Login" }, { titulo: "Dar função na equipe" }]}
            linhas={outros.map((u) => [
              <span key="u"><b>{u.full_name || "—"}</b><br /><span className="mute">{u.email}</span></span>,
              <Form key="a" action={alterarUsuario} voltar="/usuarios" rotulo="Salvar" variante="sec" pequeno>
                <input type="hidden" name="user" value={u.id} />
                <input type="hidden" name="ativo" value="sim" />
                {funcoes("treasurer")}
                <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
              </Form>,
            ])}
          />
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
