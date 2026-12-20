import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { MENU, ROTULO_PAPEL } from "@/lib/papeis";

// Todas as telas internas dependem da sessão: nunca são pré-geradas no build.
export const dynamic = "force-dynamic";

export default async function LayoutApp({
  children,
}: {
  children: React.ReactNode;
}) {
  const { perfil } = await exigirUsuario();
  const itens = MENU.filter((item) => item.papeis.includes(perfil.role));

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Financeiro da Associação</p>
            <p className="truncate text-xs text-slate-500">
              {perfil.full_name || perfil.email} · {ROTULO_PAPEL[perfil.role]}
            </p>
          </div>
          <form action="/api/sair" method="post">
            <button
              type="submit"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              Sair
            </button>
          </form>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2">
          {itens.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {item.rotulo}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
