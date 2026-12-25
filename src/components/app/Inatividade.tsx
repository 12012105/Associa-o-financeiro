"use client";

import { useEffect, useState } from "react";
import { LIMITE_SEM_USO } from "@/lib/uso";

const AVISO = 60 * 1000;
const INTERVALO = 2 * 60 * 1000;

// Depois de 30 minutos sem uso, a equipe digita a senha de novo. Quem decide é o servidor (middleware).
export function Inatividade() {
  const [avisar, setAvisar] = useState(false);

  useEffect(() => {
    let ultimo = Date.now();
    let marcado = 0;
    const sair = () => window.location.replace("/login?motivo=tempo");
    const marcar = () => {
      if (!navigator.onLine || Date.now() - marcado < INTERVALO) return;
      marcado = Date.now();
      fetch("/api/uso", { method: "POST" }).then((r) => { if (r.status === 401) sair(); }).catch(() => { marcado = 0; });
    };
    const usou = () => { ultimo = Date.now(); setAvisar(false); marcar(); };
    const conferir = async () => {
      const parado = Date.now() - ultimo;
      setAvisar(parado >= LIMITE_SEM_USO - AVISO);
      if (parado < LIMITE_SEM_USO) return;
      try {
        const r = await fetch("/api/uso", { cache: "no-store" });
        if (r.status === 401) return sair();
        const { restante } = (await r.json()) as { restante: number }; // pode ter havido uso em outra aba
        ultimo = Date.now() - (LIMITE_SEM_USO - restante);
      } catch {
        // sem internet: a tela já está coberta e o servidor encerra na volta
      }
    };
    marcar();
    const eventos = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    eventos.forEach((e) => window.addEventListener(e, usou, { passive: true }));
    const relogio = window.setInterval(() => void conferir(), 15000);
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, usou));
      window.clearInterval(relogio);
    };
  }, []);

  return avisar ? <div className="faixa-app" role="alert">Sem uso há quase 30 minutos. <b>Toque na tela</b> para continuar conectado.</div> : null;
}
