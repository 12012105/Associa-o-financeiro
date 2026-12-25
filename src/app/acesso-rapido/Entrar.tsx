"use client";

import { startTransition, useActionState, useState } from "react";
import { Antirrobo } from "@/components/Antirrobo";
import { entrarRapido, type EstadoEntrada } from "./actions";

export function Entrar({ chaveSite, lote }: { chaveSite: string; lote: string }) {
  const [estado, acao, enviando] = useActionState<EstadoEntrada, FormData>(entrarRapido, { tentativa: 0 });
  const [pin, setPin] = useState("");
  return (
    <form className="rapido" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => acao(fd)); }}>
      <label className="rot" htmlFor="lote">Número do lote</label>
      <input id="lote" name="lote" defaultValue={lote} placeholder="Ex.: 18C" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} required />
      <label className="rot" htmlFor="pin">PIN (4 números)</label>
      <input id="pin" name="pin" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="off" required />
      <Antirrobo chaveSite={chaveSite} tentativa={estado.tentativa} />
      <div className="err" role="alert">{enviando ? "" : estado.erro ?? ""}</div>
      <button type="submit" className="btn" style={{ width: "100%" }} disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
    </form>
  );
}
