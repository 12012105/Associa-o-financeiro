const MOEDA = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const NUMERO = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

export function brl(valor: number | string | null | undefined): string {
  return MOEDA.format(Number(valor ?? 0));
}

export function numero(valor: number | string | null | undefined): string {
  return valor === null || valor === undefined ? "—" : NUMERO.format(Number(valor));
}

// "2026-12-10" -> "10/12/2026" (sem fuso horário)
export function dataBR(iso: string | null | undefined): string {
  if (!iso) return "—";
  // Data com hora (timestamptz): converte para o dia em Brasília.
  const dia = iso.length > 10 ? new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date(iso)) : iso;
  const [a, m, d] = dia.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// "2026-12-01" -> "dezembro de 2026"
export function mesAno(ref: string | null | undefined): string {
  if (!ref) return "—";
  const [a, m] = ref.split("-");
  return `${MESES[Number(m) - 1]} de ${a}`;
}

// "2026-12-01" -> "12/2026"
export function mesCurto(ref: string | null | undefined): string {
  if (!ref) return "—";
  const [a, m] = ref.split("-");
  return `${m}/${a}`;
}

// Data e hora no horário de Brasília.
export function dataHoraBR(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

// Hoje (AAAA-MM-DD) no horário de Brasília.
export function hojeISO(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

// Primeiro dia do mês seguinte a uma referência AAAA-MM-01.
export function proximoMes(ref: string): string {
  const [a, m] = ref.split("-").map(Number);
  const d = new Date(Date.UTC(a, m, 1));
  return d.toISOString().slice(0, 10);
}

// Primeiro mês do sistema: a cobrança do mês usa as leituras do mês anterior e vence no dia 15.
// Até o dia 15 ainda dá para cobrar o mês atual; depois, sugere o seguinte.
export function primeiroMes(hoje: string): string {
  const mes = `${hoje.slice(0, 7)}-01`;
  return Number(hoje.slice(8, 10)) <= 15 ? mes : proximoMes(mes);
}

// "123.456" pode ser cento e vinte e três mil ou 123 vírgula 456. Na leitura, melhor recusar do que adivinhar.
export function leituraAmbigua(texto: string): boolean {
  return texto.includes(".") && !texto.includes(",");
}

export function somar(valores: Array<number | string | null | undefined>): number {
  return Math.round(valores.reduce<number>((t, v) => t + Number(v ?? 0), 0) * 100) / 100;
}

const ROTULOS: Record<string, string> = {
  aberta: "Em aberto",
  aguardando: "Aguardando conferência",
  quitada: "Quitada",
  cancelada: "Cancelada",
  em_revisao: "Em revisão",
  vencida: "Vencida",
  confirmado: "Confirmado",
  rejeitado: "Rejeitado",
  desfeito: "Desfeito",
  aprovada: "Aprovada",
  rejeitada: "Rejeitada",
  estornada: "Estornada",
  em_preparacao: "Em preparação",
  fechada: "Fechada",
  liberado: "Liberado",
  pendente: "Pendente",
  bloqueado: "Bloqueado",
  ativo: "Ativo",
  inativo: "Inativo",
  mensalidade: "Mensalidade",
  agua: "Água",
  energia: "Energia",
};

export function rotulo(s: string): string {
  return ROTULOS[s] ?? s.charAt(0).toUpperCase() + s.slice(1);
}

// "11988887777" -> "(11) 98888-7777". O que não tiver 10 ou 11 números aparece como está.
export function telefoneBR(v: string | null | undefined): string {
  const n = (v ?? "").replace(/\D/g, "");
  return /^\d{10,11}$/.test(n) ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : (v ?? "");
}
