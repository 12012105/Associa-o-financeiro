"use client";

import { useEffect, useState } from "react";

// Botão de demonstração: mostra um aviso e não grava nada.
export function BotaoPrevia({
  children,
  variante,
  mensagem = "Demonstração: nada foi gravado.",
}: {
  children: React.ReactNode;
  variante?: "sec" | "bad";
  mensagem?: string;
}) {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const t = setTimeout(() => setAberto(false), 2600);
    return () => clearTimeout(t);
  }, [aberto]);

  return (
    <>
      <button
        type="button"
        className={`btn sm ${variante ?? ""}`}
        onClick={() => setAberto(true)}
      >
        {children}
      </button>
      {aberto ? (
        <div className="toast" role="status">
          {mensagem}
        </div>
      ) : null}
    </>
  );
}
