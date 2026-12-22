import { exigirPapel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Cabecalho } from "@/components/ui";

type Registro = {
  id: number;
  occurred_at: string;
  user_email: string | null;
  action: string;
  table_name: string | null;
  record_id: string | null;
  old_data: unknown;
  new_data: unknown;
};

const ACOES: Record<string, string> = {
  INSERT: "Criação",
  UPDATE: "Alteração",
  DELETE: "Exclusão",
  LOGIN: "Entrada",
  LOGOUT: "Saída",
};

function formatarData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
}

export default async function Auditoria() {
  const { perfil } = await exigirPapel(["admin", "auditor"]);

  const supabase = await createClient();
  // A tabela audit_log não é legível pela API: a leitura passa pela função
  // listar_auditoria (migração 0009), que remove HMAC de CPF e oculta e-mail/telefone dos dados.
  const { data, error } = await supabase.rpc("listar_auditoria", { p_limite: 100 });

  const registros = (data ?? []) as unknown as Registro[];

  return (
    <div>
      <Cabecalho
        titulo="Auditoria"
        subtitulo="Dados reais. Últimos 100 registros, que não podem ser alterados nem apagados."
      />
      {perfil.role === "auditor" ? (
        <div className="note" style={{ marginBottom: 12 }}>
          Visão do auditor: e-mails de associados nunca aparecem.
        </div>
      ) : null}
      {error ? (
        <div className="note bad" role="alert" style={{ marginBottom: 12 }}>
          Não foi possível carregar a auditoria.
        </div>
      ) : null}
      <div className="list">
        {registros.map((r) => (
          <div key={r.id} className="card" style={{ padding: 12 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <b>{ACOES[r.action] ?? r.action}</b>
              <span className="mute">{formatarData(r.occurred_at)}</span>
            </div>
            <p className="mute" style={{ margin: "2px 0 0" }}>
              {r.user_email ?? "Sistema ou associado (e-mail não registrado)"}
              {r.table_name ? ` · ${r.table_name}` : ""}
            </p>
            {r.old_data || r.new_data ? (
              <details>
                <summary className="mute" style={{ cursor: "pointer" }}>
                  Ver dados
                </summary>
                <pre className="json">
                  {JSON.stringify({ antes: r.old_data, depois: r.new_data }, null, 2)}
                </pre>
              </details>
            ) : null}
          </div>
        ))}
        {registros.length === 0 && !error ? (
          <p className="mute">Nenhum registro ainda.</p>
        ) : null}
      </div>
    </div>
  );
}
