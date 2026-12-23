"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

type Turnstile = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void };
// A Cloudflare lança erro se o quadro já saiu da tela; isso nunca pode derrubar a página.
function seguro(f: () => void) {
  try { f(); } catch { /* o quadro não existe mais */ }
}
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

// Quadro da Cloudflare. `tentativa` muda a cada resposta do servidor: o código só vale uma vez e é renovado.
export function Antirrobo({ chaveSite, tentativa }: { chaveSite: string; tentativa: number }) {
  const caixa = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  function montar() {
    if (caixa.current && !widget.current && turnstile())
      widget.current = turnstile()!.render(caixa.current, { sitekey: chaveSite, language: "pt-br", size: "flexible" });
  }
  useEffect(() => () => {
    const id = widget.current;
    if (id) seguro(() => turnstile()?.remove(id));
    widget.current = null;
  }, []);
  useEffect(() => {
    const id = widget.current;
    if (tentativa > 0 && id) seguro(() => turnstile()?.reset(id));
  }, [tentativa]);

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={montar} />
      <div ref={caixa} style={{ minHeight: 65, margin: "8px 0" }} />
    </>
  );
}
