"use client";

import { useEffect, useRef, useState } from "react";

type Convite = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { __convite?: Convite } }
type Modo = "nenhum" | "botao" | "iphone" | "mac" | "android";

function descobrir(): Modo {
  if (matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone) return "nenhum";
  if (window.__convite) return "botao";
  const u = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Macintosh/.test(u) && /Version\/\d+.*Safari/.test(u)) return "mac";
  return /Android/.test(u) ? "android" : "nenhum";
}

const Compartilhar = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2" /></svg>
);
const Mais = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M12 8v8M8 12h8" /></svg>
);

export function Instalar({ className }: { className?: string }) {
  const [modo, setModo] = useState<Modo>("nenhum");
  const guia = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const ver = () => setModo(descobrir());
    const pronto = () => { window.__convite = undefined; setModo("nenhum"); };
    ver();
    window.addEventListener("convite", ver);
    window.addEventListener("appinstalled", pronto);
    return () => {
      window.removeEventListener("convite", ver);
      window.removeEventListener("appinstalled", pronto);
    };
  }, []);

  if (modo === "nenhum") return null;

  const tocar = async () => {
    const convite = window.__convite;
    if (modo !== "botao" || !convite) { guia.current?.showModal(); return; }
    window.__convite = undefined; // o navegador só aceita usar uma vez
    await convite.prompt();
    if ((await convite.userChoice).outcome === "accepted") setModo("nenhum");
    else setModo(descobrir());
  };

  return (
    <>
      <button type="button" className={className ?? "btn sec"} onClick={() => void tocar()}>Instalar aplicativo</button>
      <dialog ref={guia} className="guia" aria-label="Como instalar o aplicativo">
        <h2>Instalar o aplicativo</h2>
        {modo === "iphone" ? (
          <ol>
            <li>Abra esta página no <b>Safari</b>. Se ela veio pelo WhatsApp, copie o endereço e abra no Safari.</li>
            <li>Toque em <b>Compartilhar</b> <Compartilhar />. Pode estar dentro do botão <b>···</b>.</li>
            <li>Role e toque em <b>Adicionar à Tela de Início</b> <Mais />.</li>
            <li>Toque em <b>Adicionar</b>. Se aparecer <b>Abrir como App</b>, deixe ligado.</li>
          </ol>
        ) : modo === "mac" ? (
          <ol><li>No menu do Safari, abra <b>Arquivo</b>.</li><li>Escolha <b>Adicionar ao Dock</b>.</li></ol>
        ) : (
          <ol>
            <li>Abra esta página no <b>Chrome</b>.</li>
            <li>Toque nos <b>três pontinhos</b>, no alto.</li>
            <li>Toque em <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>.</li>
          </ol>
        )}
        <p className="mute">Na primeira vez, o aplicativo pode pedir o seu e-mail e a sua senha.</p>
        <button type="button" className="btn" onClick={() => guia.current?.close()}>Entendi</button>
      </dialog>
    </>
  );
}
