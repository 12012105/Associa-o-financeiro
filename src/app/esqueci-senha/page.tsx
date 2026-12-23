import { configTurnstile } from "@/lib/servidor/turnstile";
import { PedirLink } from "../acesso/PedirLink";
import { pedirRecuperacao } from "../acesso/actions";

export const dynamic = "force-dynamic";

export default function EsqueciSenha() {
  const t = configTurnstile();
  return (
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 22 }}>Esqueci minha senha</h1>
        <p className="mute">Enviaremos um link para você criar uma senha nova.</p>
        {t ? <PedirLink acao={pedirRecuperacao} chaveSite={t.site} botao="Enviar link" /> : <div className="note bad">Serviço temporariamente indisponível.</div>}
      </div>
    </main>
  );
}
