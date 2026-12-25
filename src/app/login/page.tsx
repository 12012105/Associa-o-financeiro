import Link from "next/link";
import { Instalar } from "@/components/app/Instalar";
import { FormularioLogin } from "./FormularioLogin";

export default async function PaginaLogin({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; ok?: string; motivo?: string }>;
}) {
  const { erro, ok, motivo } = await searchParams;
  const erroInicial =
    erro === "inativo"
      ? "Seu acesso está inativo ou não foi liberado. Fale com o administrador."
      : undefined;

  return (
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 22 }}>Associação Estância da Lagoa</h1>
        <p className="mute" style={{ marginBottom: 16 }}>
          Sistema financeiro. Acesso restrito: entre com o e-mail e a senha do seu cadastro.
        </p>
        {ok === "senha" ? <div className="note okmsg" role="status" style={{ marginBottom: 12 }}>Senha alterada. Entre com a senha nova.</div> : null}
        {motivo === "tempo" ? <div className="note warn" role="status" style={{ marginBottom: 12 }}>Por segurança, digite a senha de novo: o sistema ficou 30 minutos sem uso.</div> : null}
        <FormularioLogin erroInicial={erroInicial} />
        <Link href="/acesso-rapido" className="btn sec" style={{ width: "100%", marginTop: 12, textAlign: "center" }}>Entrar com lote e PIN</Link>
        <p style={{ textAlign: "center", marginTop: 16 }}>
          <Link href="/cadastro" style={{ color: "var(--brand)" }}>
            Sou proprietário e ainda não tenho acesso
          </Link>
        </p>
        <div style={{ textAlign: "center", marginTop: 12 }}><Instalar className="btn sec sm" /></div>
        <p className="mute" style={{ textAlign: "center", marginTop: 12, fontSize: 13 }}>
          <Link href="/privacidade" style={{ color: "inherit" }}>Política de privacidade</Link>
        </p>
      </div>
    </main>
  );
}
