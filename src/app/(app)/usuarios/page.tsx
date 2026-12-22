import { exigirPapel, type Perfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROTULO_PAPEL } from "@/lib/papeis";
import { Aviso, Cabecalho, Pill, Tabela } from "@/components/ui";
import { BotaoPrevia } from "@/components/BotaoPrevia";

type LinhaUsuario = Perfil & { created_at: string };

export default async function Usuarios() {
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
        subtitulo="Dados reais da Etapa 1, somente leitura. Alterar função ou situação exige a Etapa 2, com justificativa e auditoria."
      />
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
          ROTULO_PAPEL[u.role] ?? u.role,
          <Pill key="s" situacao={u.active ? "ativo" : "inativo"} />,
          <BotaoPrevia key="a" variante="sec" mensagem="Demonstração: a alteração de funções chega com a Etapa 2.">
            Alterar
          </BotaoPrevia>,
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
            ["Consulta", "Consulta", "Não", "Consulta", "Não"],
            ["Auditor", "Consulta", "Não", "Consulta", "Sim"],
            ["Operador de leituras", "Não", "Não", "Não", "Não"],
          ]}
        />
      </div>
      <div className="gap" />
      <Aviso>Associados (proprietários) não aparecem aqui: eles são tratados pelas solicitações de acesso.</Aviso>
    </div>
  );
}
