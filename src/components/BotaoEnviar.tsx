"use client";

import { useFormStatus } from "react-dom";

export function BotaoEnviar({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn" style={{ width: "100%", marginTop: 8 }}>
      {pending ? "Aguarde..." : children}
    </button>
  );
}
