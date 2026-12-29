"use client";
import { useEffect } from "react";
import { avisarTela, classificar } from "@/lib/tela";

// Falha inesperada na página. O caso mais comum é a página ter ficado aberta enquanto o sistema era atualizado.
export default function Erro({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => avisarTela(classificar(error, "pagina")), [error]);
  return (
    <main className="auth">
      <div className="card" role="alert">
        <h1 style={{ fontSize: 22 }}>Não foi possível concluir</h1>
        <p>
          A internet pode ter falhado ou a página estar desatualizada. <b>Se você estava gravando algo, não sabemos se foi
          gravado:</b> atualize e confira na lista antes de repetir.
        </p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Atualizar a página</button>
      </div>
    </main>
  );
}
