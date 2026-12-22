const MOEDA = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function brl(valor: number): string {
  return MOEDA.format(valor);
}

// "2026-12-10" -> "10/12/2026" (sem fuso horário)
export function dataBR(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export function rotuloSituacao(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
