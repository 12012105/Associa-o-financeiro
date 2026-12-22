import { exigirPapel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Cabecalho } from "@/components/ui";
import { ListaAuditoria, type RegistroAuditoria } from "@/components/ListaAuditoria";

export default async function Auditoria() {
  const { perfil } = await exigirPapel(["admin", "auditor"]);

  const supabase = await createClient();
  // A tabela audit_log não é legível pela API: a leitura passa pela função
  // listar_auditoria (migração 0009), que remove HMAC de CPF e oculta e-mail/telefone dos dados.
  const { data, error } = await supabase.rpc("listar_auditoria", { p_limite: 100 });

  const registros = (data ?? []) as unknown as RegistroAuditoria[];

  return (
    <div>
      <Cabecalho
        titulo="Auditoria"
        subtitulo="Dados reais. Últimos 100 registros, que não podem ser alterados nem apagados."
      />
      {perfil.role === "auditor" ? (
        <div className="note" style={{ marginBottom: 12 }}>
          Visão do auditor: o banco de dados não entrega e-mails de associados nem e-mails dentro dos dados.
        </div>
      ) : null}
      {error ? (
        <div className="note bad" role="alert" style={{ marginBottom: 12 }}>
          Não foi possível carregar a auditoria.
        </div>
      ) : null}
      <ListaAuditoria registros={registros} />
    </div>
  );
}
