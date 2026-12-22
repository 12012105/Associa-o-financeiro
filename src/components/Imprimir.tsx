"use client";

export function Imprimir() {
  return (
    <button type="button" className="btn sm sec noprint" onClick={() => window.print()}>
      Imprimir / salvar PDF
    </button>
  );
}
