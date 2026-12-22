export type RegistroAuditoria = {
  id: number;
  occurred_at: string;
  user_id: string | null;
  user_email: string | null;
  autor_papel: string | null;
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

const AUTOR_SEM_EMAIL: Record<string, string> = {
  associado: "Associado (e-mail não exibido)",
  removido: "Usuário removido (e-mail não exibido)",
  sistema: "Sistema",
};

function formatarData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

// Só exibe o que a função listar_auditoria entregou. Nenhuma regra de privacidade
// depende desta tela: o banco já devolve o e-mail do autor como nulo quando não pode aparecer.
function autor(r: RegistroAuditoria) {
  if (r.user_email) return r.user_email;
  return AUTOR_SEM_EMAIL[r.autor_papel ?? ""] ?? "Autor sem e-mail exibido";
}

export function ListaAuditoria({ registros }: { registros: RegistroAuditoria[] }) {
  return (
    <div className="list">
      {registros.map((r) => (
        <div key={r.id} className="card" style={{ padding: 12 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <b>{ACOES[r.action] ?? r.action}</b>
            <span className="mute">{formatarData(r.occurred_at)}</span>
          </div>
          <p className="mute" style={{ margin: "2px 0 0" }}>
            {autor(r)}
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
      {registros.length === 0 ? <p className="mute">Nenhum registro ainda.</p> : null}
    </div>
  );
}
