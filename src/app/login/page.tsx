import { FormularioLogin } from "./FormularioLogin";

export default async function PaginaLogin({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;
  const erroInicial =
    erro === "inativo"
      ? "Seu acesso está inativo ou não foi liberado. Fale com o administrador."
      : undefined;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4 py-8">
      <h1 className="text-xl font-semibold">Financeiro da Associação</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">
        Acesso restrito. Entre com o e-mail e a senha fornecidos pelo administrador.
      </p>
      <FormularioLogin erroInicial={erroInicial} />
    </main>
  );
}
