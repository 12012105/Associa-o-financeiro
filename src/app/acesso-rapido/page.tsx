import Link from "next/link";
import { configTurnstile } from "@/lib/servidor/turnstile";
import { Entrar } from "./Entrar";

export const dynamic = "force-dynamic";

export default async function PaginaAcessoRapido({ searchParams }: { searchParams: Promise<{ lote?: string }> }) {
  const { lote } = await searchParams;
  const t = configTurnstile();
  return (
    <main className="auth">
      <div className="card">
        <h1 style={{ fontSize: 24 }}>Acesso rápido</h1>
        <p className="mute" style={{ marginBottom: 12 }}>Digite o lote e o PIN que estão no seu cartão.</p>
        {t ? <Entrar chaveSite={t.site} lote={typeof lote === "string" ? lote.slice(0, 40) : ""} /> : <div className="note bad">Serviço temporariamente indisponível.</div>}
        <p className="mute" style={{ marginTop: 16 }}>Esqueceu o PIN? Fale com a administração da associação.</p>
        <p style={{ textAlign: "center", marginTop: 12 }}><Link href="/login" style={{ color: "var(--brand)" }}>Entrar com e-mail e senha</Link></p>
      </div>
    </main>
  );
}
