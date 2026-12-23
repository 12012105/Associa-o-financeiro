"use client";

import { useState } from "react";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { marcarContribuintes } from "../actions";

export type Opcao = { id: string; codigo: string; nome: string; medidores: string; daPlanilha: boolean };

export function Marcar({ opcoes, sugestao }: { opcoes: Opcao[]; sugestao: string }) {
  const [sel, setSel] = useState(() => new Set(opcoes.filter((o) => o.daPlanilha).map((o) => o.id)));
  const alternar = (id: string) => setSel((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const grupo = (titulo: string, lista: Opcao[]) => lista.length ? (
    <fieldset className="card" style={{ marginBottom: 12 }}>
      <legend style={{ fontWeight: 700, padding: "0 6px" }}>{titulo} ({lista.length})</legend>
      {lista.map((o) => (
        <label key={o.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--line)", cursor: "pointer" }}>
          <input type="checkbox" name="lot" value={o.id} checked={sel.has(o.id)} onChange={() => alternar(o.id)} style={{ width: 20, height: 20, flex: "none" }} />
          <span><b>{o.codigo}</b> · {o.nome}{o.medidores ? <span className="mute"> · {o.medidores}</span> : null}</span>
        </label>
      ))}
    </fieldset>
  ) : null;

  return (
    <form action={marcarContribuintes}>
      {grupo("Vieram como SIM na planilha", opcoes.filter((o) => o.daPlanilha))}
      {grupo("Outros terrenos", opcoes.filter((o) => !o.daPlanilha))}
      <div className="card">
        <label className="rot" htmlFor="mc-mes">Primeiro mês de mensalidade</label>
        <input id="mc-mes" type="month" name="competencia" defaultValue={sugestao} required />
        <label className="rot" htmlFor="mc-just">Justificativa</label>
        <input id="mc-just" name="justificativa" maxLength={500} placeholder="Ex.: início da cobrança pelo sistema" required />
        {sel.size ? <BotaoEnviar>{`Marcar ${sel.size} terreno(s)`}</BotaoEnviar> : <p className="mute">Selecione ao menos um terreno.</p>}
      </div>
    </form>
  );
}
