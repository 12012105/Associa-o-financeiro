"use client";
import { useEffect } from "react";
import { avisarTela, classificar } from "@/lib/tela";

// Percebe defeito do programa que não derruba a página inteira. Ignora extensão do navegador e script de fora.
export function VigiaDeTela() {
  useEffect(() => {
    const daqui = (t?: string) => !!t && t.includes(`${location.origin}/_next/`);
    const erro = (e: ErrorEvent) => { if (daqui(e.filename) || daqui(e.error?.stack)) avisarTela(classificar(e.error ?? { message: e.message }, "navegador")); };
    const promessa = (e: PromiseRejectionEvent) => { if (daqui(e.reason?.stack)) avisarTela(classificar(e.reason, "navegador")); };
    addEventListener("error", erro); addEventListener("unhandledrejection", promessa);
    return () => { removeEventListener("error", erro); removeEventListener("unhandledrejection", promessa); };
  }, []);
  return null;
}
