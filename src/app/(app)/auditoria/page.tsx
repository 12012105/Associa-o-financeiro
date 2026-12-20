import { exigirPapel } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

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
  await exigirPapel(["admin", "auditor"]);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_log")
    .select("id, occurred_at, user_email, action, table_name, record_id, old_data, new_data")
    .order("occurred_at", { ascending: false })
    .limit(100);

  const registros = (data ?? []) as unknown as Registro[];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Auditoria</h1>
      <p className="text-sm text-slate-600">
        Últimos 100 registros. Os registros não podem ser alterados nem apagados.
      </p>

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Não foi possível carregar a auditoria.
        </p>
      ) : null}

      <ul className="space-y-2">
        {registros.map((r) => (
          <li
            key={r.id}
            className="rounded-xl border border-slate-200 bg-white p-3 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="font-medium">{ACOES[r.action] ?? r.action}</span>
              <span className="text-xs text-slate-500">
                {formatarData(r.occurred_at)}
              </span>
            </div>
            <p className="text-slate-600">
              {r.user_email ?? "Sistema"}
              {r.table_name ? ` · ${r.table_name}` : ""}
            </p>
            {r.old_data || r.new_data ? (
              <details className="mt-1">
                <summary className="cursor-pointer text-xs text-slate-500">
                  Ver dados
                </summary>
                <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2 text-xs">
                  {JSON.stringify(
                    { antes: r.old_data, depois: r.new_data },
                    null,
                    2,
                  )}
                </pre>
              </details>
            ) : null}
          </li>
        ))}
        {registros.length === 0 && !error ? (
          <li className="text-sm text-slate-500">Nenhum registro ainda.</li>
        ) : null}
      </ul>
    </div>
  );
}
