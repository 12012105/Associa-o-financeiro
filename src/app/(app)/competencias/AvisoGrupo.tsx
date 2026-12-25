"use client";

import { useState } from "react";

// Mensagem para o grupo: só mês, vencimento e endereço. Nunca nomes, terrenos ou valores.
export function AvisoGrupo({ mes, vencimento, site }: { mes: string; vencimento: string; site: string }) {
  const [texto, setTexto] = useState(
    `Olá! As cobranças de ${mes} da Associação Estância da Lagoa já estão disponíveis.\n\nVencimento: ${vencimento}\n\nPara ver a sua, entre em ${site}\nDepois de pagar, toque em informar o pagamento.\n\nDúvidas? Fale com a administração, de preferência no particular.`,
  );
  const [copiado, setCopiado] = useState(false);
  return (
    <>
      <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setCopiado(false); }} rows={10} aria-label="Mensagem para o grupo" style={{ width: "100%", font: "inherit", padding: 10, borderRadius: 10, border: "1px solid var(--line)" }} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer">Enviar pelo WhatsApp</a>
        <button type="button" className="btn sm sec" onClick={() => navigator.clipboard.writeText(texto).then(() => setCopiado(true), () => setCopiado(false))}>{copiado ? "Copiada" : "Copiar mensagem"}</button>
      </div>
    </>
  );
}
