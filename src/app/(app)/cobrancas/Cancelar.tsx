"use client";

import { useRef, useState, type ReactNode } from "react";
import { cancelarCobrancas } from "./actions";

// Escolhe uma ou várias cobranças em aberto e cancela com uma justificativa.
export function Cancelar({ children }: { children: ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  const [n, setN] = useState(0);
  const caixas = () => [...(form.current?.querySelectorAll<HTMLInputElement>("input[name=cobranca]") ?? [])];
  const contar = () => setN(caixas().filter((c) => c.checked).length);
  const todas = (marcar: boolean) => { caixas().forEach((c) => { c.checked = marcar; }); contar(); };
  return (
    <form
      ref={form}
      action={cancelarCobrancas}
      onChange={contar}
      onSubmit={(e) => { if (!window.confirm(`Cancelar ${n} cobrança(s)? Cobrança cancelada não volta a ficar em aberto.`)) e.preventDefault(); }}
    >
      <input type="hidden" name="voltar" value="/cobrancas" />
      <p className="mute" style={{ marginBottom: 6 }}>
        Para cancelar, marque as cobranças.{" "}
        <button type="button" className="btn sm sec" onClick={() => todas(n === 0)}>{n === 0 ? "Marcar todas da lista" : "Desmarcar"}</button>
      </p>
      {children}
      {n > 0 ? (
        <div className="card" style={{ marginTop: 10 }}>
          <h2>Cancelar {n} cobrança(s)</h2>
          <p className="mute">
            A cobrança sai das dívidas e dos totais e fica no histórico. As leituras não mudam, e o consumo dela não é cobrado no mês
            seguinte. O proprietário vê a justificativa. Se o valor está errado, use Reabrir o mês, em Fechamento do mês.
          </p>
          <div className="row">
            <input name="justificativa" required maxLength={300} placeholder="Justificativa (obrigatória)" aria-label="Justificativa do cancelamento" />
            <button type="submit" className="btn bad">Cancelar cobrança(s)</button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
