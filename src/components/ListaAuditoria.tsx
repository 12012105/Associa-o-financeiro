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
  details?: Record<string, unknown> | null;
};

const ACOES: Record<string, string> = {
  INSERT: "Criação",
  UPDATE: "Alteração",
  DELETE: "Exclusão",
  LOGIN: "Entrada",
  LOGOUT: "Saída",
  EMAIL_CONFIRMADO: "E-mail confirmado",
  SENHA_REDEFINIDA: "Senha redefinida pelo link do e-mail",
  COMPETENCIA_ABERTA: "Competência aberta",
  COMPETENCIA_FECHADA: "Competência fechada",
  COMPETENCIA_REABERTA: "Competência reaberta",
  COBRANCA_CANCELADA: "Cobrança cancelada",
  CONSUMO_CORRIGIDO: "Consumo corrigido na cobrança",
  LEITURA_LANCADA: "Leitura lançada",
  LEITURA_CORRIGIDA: "Leitura corrigida",
  PAGAMENTO_INFORMADO: "Pagamento informado",
  PAGAMENTO_CONFIRMADO: "Pagamento confirmado",
  PAGAMENTO_REJEITADO: "Pagamento rejeitado",
  PAGAMENTO_REGISTRADO_TESOUREIRO: "Pagamento registrado pelo tesoureiro",
  CONFIRMACAO_DESFEITA: "Confirmação desfeita",
  DESPESA_LANCADA: "Despesa lançada",
  DESPESA_APROVADA: "Despesa aprovada",
  DESPESA_REJEITADA: "Despesa rejeitada",
  DESPESA_REENVIADA: "Despesa reenviada",
  DESPESA_ESTORNADA: "Despesa estornada",
  PROPRIETARIO_CADASTRADO: "Proprietário cadastrado",
  PROPRIETARIO_CORRIGIDO: "Dados do proprietário corrigidos",
  TERRENO_CADASTRADO: "Terreno cadastrado",
  IMPORTACAO_CADASTROS: "Planilha de cadastros importada",
  MEDIDOR_CADASTRADO: "Medidor cadastrado",
  CONTRIBUINTE_MARCADO: "Terreno marcado como contribuinte",
  ACESSO_RAPIDO_CRIADO: "Acesso rápido criado",
  ACESSO_RAPIDO_PIN_TROCADO: "PIN do acesso rápido trocado",
  ACESSO_RAPIDO_TRAVADO: "Acesso rápido travado por erros",
  ACESSO_RAPIDO_DESTRAVADO: "Acesso rápido destravado",
  ACESSO_RAPIDO_DESLIGADO: "Acesso rápido desligado",
  LINK_SENHA_GERADO: "Link de senha gerado para a equipe",
  TERRENO_PROPRIETARIO_ADICIONADO: "Proprietário adicionado ao terreno",
  TERRENO_PROPRIETARIO_REMOVIDO: "Proprietário removido do terreno",
  TERRENO_PROPRIETARIO_ALTERADO: "Proprietário do terreno alterado",
  ACESSO_PORTAL_LIBERADO: "Acesso ao portal liberado",
  ACESSO_PORTAL_BLOQUEADO: "Acesso ao portal bloqueado",
  PERFIL_ALTERADO: "Perfil de usuário alterado",
  SOLICITACAO_APROVADA: "Solicitação aprovada",
  SOLICITACAO_REJEITADA: "Solicitação rejeitada",
  SOLICITACAO_REABERTA: "Solicitação reaberta",
};

function resumo(d: Record<string, unknown> | null | undefined): string {
  if (!d) return "";
  const j = typeof d.justificativa === "string" ? d.justificativa : typeof d.motivo === "string" ? d.motivo : "";
  return j ? `Justificativa: ${j}` : "";
}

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
          {resumo(r.details) ? <p style={{ margin: "4px 0 0" }}>{resumo(r.details)}</p> : null}
          {r.old_data || r.new_data || r.details ? (
            <details>
              <summary className="mute" style={{ cursor: "pointer" }}>
                Ver dados
              </summary>
              <pre className="json">
                {JSON.stringify({ antes: r.old_data, depois: r.new_data, detalhes: r.details }, null, 2)}
              </pre>
            </details>
          ) : null}
        </div>
      ))}
      {registros.length === 0 ? <p className="mute">Nenhum registro ainda.</p> : null}
    </div>
  );
}
