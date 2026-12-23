import { configTurnstile } from "@/lib/servidor/turnstile";
import { PedirLink } from "../acesso/PedirLink";
import { pedirConfirmacao } from "../acesso/actions";
import { Confirmar } from "./Confirmar";

export const dynamic = "force-dynamic";

export default async function PaginaConfirmar({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const { token_hash: token } = await searchParams;
  const t = configTurnstile();
  return (
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 22 }}>Confirmar e-mail</h1>
        {typeof token === "string" && token ? (
          <Confirmar token={token} />
        ) : (
          <>
            <p className="mute">Peça outro link de confirmação do seu cadastro.</p>
            {t ? <PedirLink acao={pedirConfirmacao} chaveSite={t.site} botao="Enviar link" /> : <div className="note bad">Serviço temporariamente indisponível.</div>}
          </>
        )}
      </div>
    </main>
  );
}
