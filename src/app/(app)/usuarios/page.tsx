import { exigirPapel, type Perfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROTULO_PAPEL } from "@/lib/papeis";
import { Aviso, Cabecalho, Pill, Tabela } from "@/components/ui";
import { Form, Retorno } from "@/components/ui";
import { PAPEIS } from "@/lib/papeis";
import { alterarUsuario } from "./actions";

type LinhaUsuario = Perfil & { created_at: string };

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  await exigirPapel(["admin"]);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, active, created_at")
    .order("created_at", { ascending: true });

  const usuarios = (data ?? []) as unknown as LinhaUsuario[];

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
      <Tabela
        colunas={[
          { titulo: "Usuário" },
          { titulo: "Função" },
          { titulo: "Situação" },
          { titulo: "" },
        ]}
        linhas={usuarios.map((u) => [
          <span key="u">
            <b>{u.full_name || "—"}</b>
            <br />
            <span className="mute">{u.email}</span>
          </span>,
          (u.role as string) === "view" ? "Consulta (descontinuado)" : (ROTULO_PAPEL[u.role] ?? u.role),
          <Pill key="s" situacao={u.active ? "ativo" : "inativo"} />,
          <Form key="a" action={alterarUsuario} voltar="/usuarios" rotulo="Salvar" variante="sec" pequeno>
            <input type="hidden" name="user" value={u.id} />
            <select name="role" defaultValue={u.role} aria-label="Função">
              {PAPEIS.filter((p) => p !== "associado").map((p) => <option key={p} value={p}>{ROTULO_PAPEL[p]}</option>)}
            </select>
            <select name="ativo" defaultValue={u.active ? "sim" : "nao"} aria-label="Situação">
              <option value="sim">Ativo</option>
              <option value="nao">Inativo</option>
            </select>
            <input name="justificativa" placeholder="Justificativa" required aria-label="Justificativa" />
          </Form>,
        ])}
        vazio="Nenhum usuário encontrado."
      />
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
