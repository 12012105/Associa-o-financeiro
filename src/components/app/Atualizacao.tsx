"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

const HORA = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const ESPERA = 60 * 1000;
const cobrir = (sim: boolean) => document.documentElement.toggleAttribute("data-antigo", sim);

// Mostra a hora dos dados e nunca exibe tela antiga: ao voltar para o aplicativo, busca de novo antes de mostrar.
export function Atualizacao() {
  const router = useRouter();
  const caminho = usePathname();
  const busca = useSearchParams().toString();
  const [buscando, iniciar] = useTransition();
  const [hora, setHora] = useState("");
  const [demorou, setDemorou] = useState(false);
  const saiu = useRef(0);
  const devendo = useRef(false);

  const atualizar = useCallback(() => {
    cobrir(true);
    if (!navigator.onLine) { devendo.current = true; return; }
    devendo.current = false;
    setDemorou(false);
    iniciar(() => router.refresh());
  }, [router]);

  useEffect(() => {
    if (buscando) {
      const t = window.setTimeout(() => setDemorou(true), 15000);
      return () => window.clearTimeout(t);
    }
    if (!devendo.current && document.visibilityState === "visible") cobrir(false);
    setHora(HORA.format(new Date()));
  }, [buscando, caminho, busca]);

  useEffect(() => {
    const visibilidade = () => {
      if (document.visibilityState === "hidden") {
        saiu.current = Date.now();
        cobrir(true);
        return;
      }
      const fora = saiu.current ? Date.now() - saiu.current : 0;
      saiu.current = 0;
      if (fora > ESPERA || devendo.current) atualizar();
      else cobrir(false);
    };
    const pagina = (e: PageTransitionEvent) => { if (e.persisted) atualizar(); };
    const caiu = () => { devendo.current = true; };
    const voltou = () => { if (devendo.current) atualizar(); };
    const historico = () => window.setTimeout(atualizar, 0); // "Voltar" reaproveita a tela anterior
    document.addEventListener("visibilitychange", visibilidade);
    window.addEventListener("pageshow", pagina);
    window.addEventListener("offline", caiu);
    window.addEventListener("online", voltou);
    window.addEventListener("popstate", historico);
    return () => {
      document.removeEventListener("visibilitychange", visibilidade);
      window.removeEventListener("pageshow", pagina);
      window.removeEventListener("offline", caiu);
      window.removeEventListener("online", voltou);
      window.removeEventListener("popstate", historico);
      cobrir(false);
    };
  }, [atualizar]);

  return (
    <div className="atualizado noprint" aria-live="polite">
      {buscando ? (demorou ? "Está demorando. Confira a internet." : "Buscando dados atualizados…") : hora ? `Atualizado às ${hora}` : ""}
      {!buscando && hora ? <button type="button" onClick={atualizar}>Atualizar</button> : null}
      {buscando && demorou ? <button type="button" onClick={() => window.location.reload()}>Recarregar</button> : null}
    </div>
  );
}
