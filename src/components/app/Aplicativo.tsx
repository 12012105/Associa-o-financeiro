"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const VERSAO = process.env.NEXT_PUBLIC_VERSAO ?? "local";

// Em todas as páginas: registra o aplicativo, avisa a falta de internet, trava envios e percebe versão nova.
export function Aplicativo() {
  const [semRede, setSemRede] = useState(false);
  const [nova, setNova] = useState(false);
  const digitou = useRef(false);
  const caminho = usePathname();

  useEffect(() => { digitou.current = false; }, [caminho]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => undefined);
    }
    const rede = () => {
      document.documentElement.toggleAttribute("data-sem-rede", !navigator.onLine);
      setSemRede(!navigator.onLine);
    };
    // Sem internet, nada é enviado nem fica em fila, e a página não é trocada (não se perde o que foi digitado).
    const travar = (e: Event) => {
      if (navigator.onLine) return;
      if (e.type === "click" && !(e.target as Element | null)?.closest?.("a[href], button[type=submit]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const anotar = () => { digitou.current = true; };
    const conferirVersao = async (podeRecarregar: boolean) => {
      if (!navigator.onLine) return;
      try {
        const r = await fetch("/api/versao", { cache: "no-store" });
        const { versao } = (await r.json()) as { versao?: string };
        if (!r.ok || !versao || versao === VERSAO) return;
        if (podeRecarregar && !digitou.current) window.location.reload();
        else setNova(true);
      } catch {
        // sem resposta: tenta na próxima vez
      }
    };
    const voltou = () => { if (document.visibilityState === "visible") void conferirVersao(true); };
    rede();
    window.addEventListener("online", rede);
    window.addEventListener("offline", rede);
    window.addEventListener("submit", travar, true);
    window.addEventListener("click", travar, true);
    window.addEventListener("input", anotar, true);
    document.addEventListener("visibilitychange", voltou);
    const relogio = window.setInterval(() => void conferirVersao(false), 10 * 60 * 1000);
    return () => {
      window.removeEventListener("online", rede);
      window.removeEventListener("offline", rede);
      window.removeEventListener("submit", travar, true);
      window.removeEventListener("click", travar, true);
      window.removeEventListener("input", anotar, true);
      document.removeEventListener("visibilitychange", voltou);
      window.clearInterval(relogio);
    };
  }, []);

  if (semRede) {
    return (
      <div className="faixa-app bad" role="alert">
        <b>Sem conexão.</b> Os valores estão escondidos e nada pode ser gravado até a internet voltar.
      </div>
    );
  }
  if (nova) {
    return (
      <div className="faixa-app" role="status">
        Há uma versão nova do sistema. Salve o que estiver digitando.{" "}
        <button type="button" onClick={() => window.location.reload()}>Atualizar agora</button>
      </div>
    );
  }
  return null;
}
