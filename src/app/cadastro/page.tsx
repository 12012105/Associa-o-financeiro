import Link from "next/link";
import { configTurnstile } from "@/lib/servidor/turnstile";
import { FormularioCadastro } from "./FormularioCadastro";

export const dynamic = "force-dynamic";

export default function Cadastro() {
  const turnstile = configTurnstile();
  const aberto = turnstile && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.CPF_HMAC_KEY;
  return (
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 22 }}>Cadastro de proprietário</h1>
        <p className="mute">
          Só para proprietários de terrenos. O acesso é liberado depois que a administração conferir os dados.
        </p>
        {turnstile?.teste ? (
          <div className="note warn" style={{ margin: "10px 0" }}>
            <b>Ambiente de testes.</b> A solicitação é gravada no banco de testes. Use só dados fictícios.
          </div>
        ) : null}
        {aberto ? (
          <FormularioCadastro chaveSite={turnstile.site} />
        ) : (
          <>
            <div className="note bad" style={{ margin: "10px 0" }}>O cadastro está temporariamente indisponível.</div>
            <Link href="/login" className="btn">Voltar ao login</Link>
          </>
        )}
        <p className="mute" style={{ textAlign: "center", marginTop: 12, fontSize: 13 }}>
          <Link href="/privacidade" style={{ color: "inherit" }}>Política de privacidade</Link>
        </p>
      </div>
    </main>
  );
}
