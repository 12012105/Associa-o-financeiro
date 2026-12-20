import { exigirPapel, type Perfil } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ROTULO_PAPEL } from "@/lib/papeis";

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
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Usuários</h1>
      <p className="text-sm text-slate-600">
        Nesta etapa a lista é somente leitura. Criar, convidar e alterar
        perfis de usuários chega na Etapa 2.
      </p>

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Não foi possível carregar os usuários.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-3 py-2 font-medium">Nome</th>
              <th className="px-3 py-2 font-medium">E-mail</th>
              <th className="px-3 py-2 font-medium">Perfil</th>
              <th className="px-3 py-2 font-medium">Situação</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2">{u.full_name || "—"}</td>
                <td className="px-3 py-2">{u.email}</td>
                <td className="px-3 py-2">{ROTULO_PAPEL[u.role]}</td>
                <td className="px-3 py-2">{u.active ? "Ativo" : "Inativo"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
