import { exigirUsuario } from "@/lib/auth";
import { DESCRICAO_PAPEL, ROTULO_PAPEL } from "@/lib/papeis";

export default async function Painel({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string }>;
}) {
  const { perfil } = await exigirUsuario();
  const { aviso } = await searchParams;

  return (
    <div className="space-y-4">
      {aviso === "sem-permissao" ? (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800"
        >
          Você não tem permissão para acessar essa página.
        </p>
      ) : null}

      <h1 className="text-xl font-semibold">
        Olá, {perfil.full_name || perfil.email}
      </h1>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-500">Seu perfil</p>
        <p className="text-lg font-medium">{ROTULO_PAPEL[perfil.role]}</p>
        <p className="mt-1 text-sm text-slate-600">
          {DESCRICAO_PAPEL[perfil.role]}
        </p>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-medium">Etapa 1 concluída: fundação</p>
        <p className="mt-1 text-sm text-slate-600">
          Login, perfis, permissões e auditoria estão ativos. Os cadastros e
          lançamentos financeiros chegam nas próximas etapas.
        </p>
      </section>
    </div>
  );
}
