import Link from "next/link";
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
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 22 }}>Associação Estância da Lagoa</h1>
        <p className="mute" style={{ marginBottom: 16 }}>
          Sistema financeiro. Acesso restrito: entre com o e-mail e a senha fornecidos pelo administrador.
        </p>
        <FormularioLogin erroInicial={erroInicial} />
        <p style={{ textAlign: "center", marginTop: 16 }}>
          <Link href="/cadastro" style={{ color: "var(--brand)" }}>
            Sou proprietário e ainda não tenho acesso
          </Link>
        </p>
      </div>
    </main>
  );
}
