"use client";

import { useFormStatus } from "react-dom";

export function BotaoEnviar({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-60"
    >
      {pending ? "Aguarde..." : children}
    </button>
  );
}
